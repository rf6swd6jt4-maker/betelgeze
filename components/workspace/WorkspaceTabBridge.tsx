"use client"

import { useCallback, useEffect, useRef, useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
    isWorkspaceOnboardingBuilderUrl,
    isReopenClosedTabShortcut,
    normalizeWorkspaceUrl,
    WORKSPACE_TAB_FRAME_PARAM,
    WORKSPACE_TAB_REDIRECT_PARAM,
    WORKSPACE_TAB_MESSAGE_SOURCE,
    workspaceTabRecordTitleForUrl,
    workspaceRouteIsRecordDetail,
    type WorkspaceTabFrameMessage,
    type WorkspaceTabParentMessage,
} from "@/lib/workspace-tabs"
import { WORKSPACE_TAB_VISIBILITY_EVENT } from "@/components/workspace/useWorkspaceTabActive"
import { openOnboardingBuilderWindow } from "@/lib/onboarding-builder-window"
import { WORKSPACE_FRAME_NAVIGATION_EVENT } from "@/lib/workspace-frame-navigation"
import { WORKSPACE_FRAME_PAGE_ATTRIBUTE } from "@/lib/workspace-tab-departure"
import { focusedChatComposer } from "@/lib/workspace-composer-viewport"
import { PullToRefresh } from "@/components/workspace/PullToRefresh"
import { parseWorkspaceDetailPreview, storeWorkspaceDetailPreview } from "@/lib/workspace-detail-preview"
import {
    flushWorkspaceAutosaves,
    WORKSPACE_MUTATION_END,
    WORKSPACE_MUTATION_START,
    type WorkspaceMutationEventDetail,
} from "@/lib/workspace-mutations"

type Props = {
    tabId: string
    workspaceSlug: string
}

export function WorkspaceTabBridge({ tabId, workspaceSlug }: Props) {
    const [active, setActive] = useState(false)
    const pathname = usePathname()
    const router = useRouter()
    const searchParams = useSearchParams()
    const redirectProofRef = useRef<{ url: string; replacedUrl: string } | null>(null)
    const refreshStartedRef = useRef(false)
    const [refreshPending, startRefreshTransition] = useTransition()
    const refresh = useCallback(() => startRefreshTransition(() => router.refresh()), [router])

    useEffect(() => {
        // Document lifetime marker: a later missing receiver must not imply
        // that this formerly usable page has no draft owner.
        document.documentElement.setAttribute(WORKSPACE_FRAME_PAGE_ATTRIBUTE, "true")
    }, [])

    useEffect(() => {
        if (refreshPending) {
            refreshStartedRef.current = true
            const message: WorkspaceTabFrameMessage = {
                source: WORKSPACE_TAB_MESSAGE_SOURCE,
                target: "host",
                tabId,
                type: "refresh-start",
            }
            window.parent.postMessage(message, window.location.origin)
            return
        }
        if (!refreshStartedRef.current) return
        refreshStartedRef.current = false
        const message: WorkspaceTabFrameMessage = {
            source: WORKSPACE_TAB_MESSAGE_SOURCE,
            target: "host",
            tabId,
            type: "refresh-end",
        }
        window.parent.postMessage(message, window.location.origin)
    }, [refreshPending, tabId])

    useEffect(() => {
        function reportLocation() {
            const params = new URLSearchParams(searchParams.toString())
            params.delete("pollStarted")
            const query = params.toString()
            const url = normalizeWorkspaceUrl(`${pathname}${query ? `?${query}` : ""}${window.location.hash}`, workspaceSlug, window.location.origin)
            const current = new URL(window.location.href)
            const replacedUrl = current.searchParams.get(WORKSPACE_TAB_REDIRECT_PARAM)
            const committedRedirect = replacedUrl && current.searchParams.get(WORKSPACE_TAB_FRAME_PARAM) === tabId
                && normalizeWorkspaceUrl(current.href, workspaceSlug, window.location.origin) === url
            if (committedRedirect) {
                // Consume transport metadata without starting another Next read.
                current.searchParams.delete(WORKSPACE_TAB_REDIRECT_PARAM)
                window.history.replaceState(window.history.state, "", `${current.pathname}${current.search}${current.hash}`)
                redirectProofRef.current = { url, replacedUrl }
            } else if (redirectProofRef.current?.url !== url) {
                redirectProofRef.current = null
            }
            const proof = redirectProofRef.current
            const message: WorkspaceTabFrameMessage = {
                source: WORKSPACE_TAB_MESSAGE_SOURCE,
                target: "host",
                tabId,
                type: proof ? "location-replace" : "location",
                url,
                ...(proof ? { replacedUrl: proof.replacedUrl } : {}),
            }
            window.parent.postMessage(message, window.location.origin)
        }

        reportLocation()
        window.addEventListener("hashchange", reportLocation)
        window.addEventListener("betelgeze:frame-navigation-committed", reportLocation)
        return () => {
            window.removeEventListener("hashchange", reportLocation)
            window.removeEventListener("betelgeze:frame-navigation-committed", reportLocation)
        }
    }, [pathname, searchParams, tabId, workspaceSlug])

    useEffect(() => {
        let lastReport = ""
        function reportTitle() {
            const url = normalizeWorkspaceUrl(window.location.href, workspaceSlug, window.location.origin)
            const name = document.querySelector("[data-workspace-record-title]")?.getAttribute("data-workspace-record-title") ?? ""
            const title = workspaceTabRecordTitleForUrl(url, workspaceSlug, name)
            // The record the page sits under, when the address holds only its id (lib/workspace-breadcrumb.ts).
            const parentTitle = title ? document.querySelector("[data-workspace-record-parent]")?.getAttribute("data-workspace-record-parent")?.trim().slice(0, 160) || undefined : undefined
            const report = JSON.stringify([url, title, parentTitle])
            if (report === lastReport) return
            lastReport = report
            const message: WorkspaceTabFrameMessage = {
                source: WORKSPACE_TAB_MESSAGE_SOURCE, target: "host", tabId,
                type: "record-title", url, title, parentTitle,
            }
            window.parent.postMessage(message, window.location.origin)
        }
        reportTitle()
        // Headers can stream in after the bridge or change after a record edit.
        const observer = new MutationObserver(reportTitle)
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-workspace-record-title", "data-workspace-record-parent"] })
        return () => observer.disconnect()
    }, [pathname, searchParams, tabId, workspaceSlug])

    useEffect(() => {
        let contextObstructed = false

        function reportContextObstruction(nextObstructed: boolean) {
            if (contextObstructed === nextObstructed) return
            contextObstructed = nextObstructed
            const message: WorkspaceTabFrameMessage = {
                source: WORKSPACE_TAB_MESSAGE_SOURCE,
                target: "host",
                tabId,
                type: "context-obstruction",
                contextObstructed: nextObstructed,
            }
            window.parent.postMessage(message, window.location.origin)
        }

        function updateContextObstruction() {
            reportContextObstruction(Boolean(document.querySelector("[data-loading-overlay]")))
        }

        function reportNavigationStart(url: string) {
            const message: WorkspaceTabFrameMessage = {
                source: WORKSPACE_TAB_MESSAGE_SOURCE,
                target: "host",
                tabId,
                type: "navigation-start",
                url: normalizeWorkspaceUrl(url, workspaceSlug, window.location.origin),
            }
            window.parent.postMessage(message, window.location.origin)
        }

        async function preserveFrameNavigation(event: MouseEvent) {
            if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            const target = event.target
            if (!(target instanceof Element)) return
            const anchor = target.closest("a[href]") as HTMLAnchorElement | null
            if (!anchor || anchor.hasAttribute("download")) return
            if (anchor.getAttribute("aria-disabled") === "true") {
                event.preventDefault()
                return
            }
            const destination = new URL(anchor.href, window.location.href)
            if (destination.origin !== window.location.origin || destination.searchParams.has(WORKSPACE_TAB_FRAME_PARAM)) return
            if (anchor.hasAttribute("data-workspace-instant-filter")) return
            const nextUrl = `${destination.pathname}${destination.search}${destination.hash}`
            if (isWorkspaceOnboardingBuilderUrl(nextUrl, workspaceSlug, window.location.origin)) {
                event.preventDefault()
                openOnboardingBuilderWindow(nextUrl, workspaceSlug)
                window.dispatchEvent(new Event("betelgeze:workspace-navigation-start"))
                reportNavigationStart(nextUrl)
                window.dispatchEvent(new CustomEvent(WORKSPACE_FRAME_NAVIGATION_EVENT, { detail: { url: nextUrl } }))
                return
            }
            if (anchor.target === "_blank") return
            const currentUrl = normalizeWorkspaceUrl(`${window.location.pathname}${window.location.search}${window.location.hash}`, workspaceSlug, window.location.origin)
            if (normalizeWorkspaceUrl(nextUrl, workspaceSlug, window.location.origin) === currentUrl) return
            if (workspaceRouteIsRecordDetail(nextUrl, workspaceSlug, window.location.origin)) {
                event.preventDefault()
                const detailPreview = parseWorkspaceDetailPreview(anchor.closest("[data-workspace-detail-preview]")?.getAttribute("data-workspace-detail-preview"))
                if (detailPreview) storeWorkspaceDetailPreview(nextUrl, detailPreview)
                const message: WorkspaceTabFrameMessage = {
                    source: WORKSPACE_TAB_MESSAGE_SOURCE,
                    target: "host",
                    tabId,
                    type: "open-tab",
                    url: nextUrl,
                    detailPreview: detailPreview ?? undefined,
                }
                window.parent.postMessage(message, window.location.origin)
                return
            }
            event.preventDefault()
            // Stop page-local refreshers before starting the App Router
            // transition. The root receiver survives route loading and error
            // boundaries and fences overlapping draft flushes.
            window.dispatchEvent(new Event("betelgeze:workspace-navigation-start"))
            reportNavigationStart(nextUrl)
            window.dispatchEvent(new CustomEvent(WORKSPACE_FRAME_NAVIGATION_EVENT, { detail: { url: nextUrl } }))
        }

        async function receiveHostMessage(event: MessageEvent<WorkspaceTabParentMessage>) {
            if (event.origin !== window.location.origin) return
            const message = event.data
            if (message?.source !== WORKSPACE_TAB_MESSAGE_SOURCE || message.target !== "frame" || message.tabId !== tabId) return

            if (message.type === "probe") {
                const current = normalizeWorkspaceUrl(`${window.location.pathname}${window.location.search}${window.location.hash}`, workspaceSlug, window.location.origin)
                // Replay a missed commit acknowledgement using the existing
                // probe, without retaining metadata in the URL or reading again.
                if (redirectProofRef.current?.url !== current) redirectProofRef.current = null
                const proof = redirectProofRef.current
                const reply: WorkspaceTabFrameMessage = {
                    source: WORKSPACE_TAB_MESSAGE_SOURCE,
                    target: "host",
                    tabId,
                    type: proof ? "location-replace" : "location",
                    url: current,
                    ...(proof ? { replacedUrl: proof.replacedUrl } : {}),
                }
                window.parent.postMessage(reply, window.location.origin)
            } else if (message.type === "activate") {
                if (message.url && redirectProofRef.current?.url === normalizeWorkspaceUrl(message.url, workspaceSlug, window.location.origin)
                    && redirectProofRef.current.url === normalizeWorkspaceUrl(window.location.href, workspaceSlug, window.location.origin)) {
                    redirectProofRef.current = null
                }
                setActive(Boolean(message.active))
                if (!message.active) focusedChatComposer(document)?.blur()
                document.body.dataset.workspaceTabActive = message.active ? "true" : "false"
                window.dispatchEvent(new Event(WORKSPACE_TAB_VISIBILITY_EVENT))
                if (!message.active) await flushWorkspaceAutosaves()
                if (message.active && message.refresh) {
                    startRefreshTransition(() => router.refresh())
                }
            }
        }

        function reportPossibleMutation(event?: Event) {
            if (event?.target instanceof HTMLFormElement && event.target.dataset.workspaceMutationScope === "local") return
            const message: WorkspaceTabFrameMessage = {
                source: WORKSPACE_TAB_MESSAGE_SOURCE,
                target: "host",
                tabId,
                type: "mutation",
            }
            window.parent.postMessage(message, window.location.origin)
        }

        function reportActionState(type: "action-start" | "action-end") {
            const message: WorkspaceTabFrameMessage = {
                source: WORKSPACE_TAB_MESSAGE_SOURCE,
                target: "host",
                tabId,
                type,
            }
            window.parent.postMessage(message, window.location.origin)
        }

        const reportActionStart = () => reportActionState("action-start")
        const reportActionEnd = () => reportActionState("action-end")
        const reportMutationStart = (event: Event) => {
            const detail = (event as CustomEvent<WorkspaceMutationEventDetail>).detail
            const message: WorkspaceTabFrameMessage = {
                source: WORKSPACE_TAB_MESSAGE_SOURCE,
                target: "host",
                tabId,
                type: "mutation-start",
                mutationId: detail?.mutationId,
            }
            window.parent.postMessage(message, window.location.origin)
        }
        const reportMutationEnd = (event: Event) => {
            const detail = (event as CustomEvent<WorkspaceMutationEventDetail>).detail
            const message: WorkspaceTabFrameMessage = {
                source: WORKSPACE_TAB_MESSAGE_SOURCE,
                target: "host",
                tabId,
                type: "mutation-end",
                mutationId: detail?.mutationId,
                mutationFailed: detail?.failed === true,
                mutationError: detail?.error,
            }
            window.parent.postMessage(message, window.location.origin)
        }

        function forwardTabShortcut(event: KeyboardEvent) {
            if (!isReopenClosedTabShortcut(event)) return
            event.preventDefault()
            const message: WorkspaceTabFrameMessage = {
                source: WORKSPACE_TAB_MESSAGE_SOURCE,
                target: "host",
                tabId,
                type: "reopen-closed-tab",
            }
            window.parent.postMessage(message, window.location.origin)
        }

        window.addEventListener("message", receiveHostMessage)
        document.addEventListener("click", preserveFrameNavigation, true)
        document.addEventListener("submit", reportPossibleMutation, true)
        document.addEventListener("keydown", forwardTabShortcut)
        window.addEventListener("betelgeze:workspace-mutation", reportPossibleMutation)
        window.addEventListener("betelgeze:workspace-action-start", reportActionStart)
        window.addEventListener("betelgeze:workspace-action-end", reportActionEnd)
        window.addEventListener(WORKSPACE_MUTATION_START, reportMutationStart)
        window.addEventListener(WORKSPACE_MUTATION_END, reportMutationEnd)
        const observer = new MutationObserver(updateContextObstruction)
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-work-item-popup", "data-loading-overlay"] })
        updateContextObstruction()
        return () => {
            window.removeEventListener("message", receiveHostMessage)
            document.removeEventListener("click", preserveFrameNavigation, true)
            document.removeEventListener("submit", reportPossibleMutation, true)
            document.removeEventListener("keydown", forwardTabShortcut)
            window.removeEventListener("betelgeze:workspace-mutation", reportPossibleMutation)
            window.removeEventListener("betelgeze:workspace-action-start", reportActionStart)
            window.removeEventListener("betelgeze:workspace-action-end", reportActionEnd)
            window.removeEventListener(WORKSPACE_MUTATION_START, reportMutationStart)
            window.removeEventListener(WORKSPACE_MUTATION_END, reportMutationEnd)
            observer.disconnect()
            reportContextObstruction(false)
            delete document.body.dataset.workspaceTabActive
        }
    }, [router, startRefreshTransition, tabId, workspaceSlug])

    return <PullToRefresh active={active} refreshing={refreshPending} onRefresh={refresh} />
}
