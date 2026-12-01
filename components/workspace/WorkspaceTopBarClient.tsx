"use client"

import { workspaceFrameHasNavigationReceiver } from "@/lib/workspace-frame-navigation"
import { captureWorkspaceFrameIdentity, confirmWorkspaceFrameDeparture, prepareWorkspaceFrameDeparture, workspaceFrameDepartureReceiverReady, waitForWorkspaceFrameDepartureReceiver, workspaceResidentEvictions } from "@/lib/workspace-tab-departure"
import { createWorkspaceShellStorage } from "@/lib/workspace-shell-storage"

import { useOnline } from "@/components/pwa/useOnline"
import { WorkspaceOfflineStatus } from "@/components/pwa/WorkspaceOfflineStatus"

import { requestChatViewportMotion } from "@/lib/chat-viewport-motion"
import { COMPOSER_KEYBOARD_MOTION_MS, createComposerViewportController } from "@/lib/composer-viewport-controller"
import { readChatLayoutBottom, readChatViewportBottom, recordChatViewportDiagnostic } from "@/lib/chat-viewport-state"
import { createViewportOriginRecovery } from "@/lib/viewport-origin-recovery"
import { createWorkspaceVisualOrigin } from "@/lib/workspace-visual-origin"
import { observeMobileWorkspaceViewport } from "@/lib/mobile-workspace-viewport"
import { MOBILE_CONVERSATION_VISIBILITY_EVENT, mobileConversationIsOpen } from "@/lib/mobile-conversation-viewport"

/* eslint-disable @next/next/no-img-element */

import Link from "next/link"
import { beginWorkspaceTabGesture } from "@/lib/workspace-tab-gesture"
import dynamic from "next/dynamic"
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { flushSync } from "react-dom"
import { NativeWorkspaceTab, nativePanelCacheKey, type NativePanelSnapshot, type NativeTabHandle, type NativeTabNavigationRequest, type NativeTabNavigationCommit } from "@/components/workspace/NativeWorkspaceTab"
import { NativeCommunicationsTab } from "@/components/workspace/NativeCommunicationsTab"
import { communicationsLocation, type NativeCommunicationsSnapshot } from "@/lib/communications/native-host"
import { beginWorkspaceInteraction } from "@/lib/workspace-performance"
import { WorkspaceNavigationPerformanceTracker } from "@/lib/workspace-performance-contract"
import { createWorkspaceNavigationDeadline, workspaceNavigationReadyMatches } from "@/lib/workspace-navigation-lifecycle"
import { WorkspaceRecordCache } from "@/lib/workspace-record-cache"
import { WorkspaceTabScrollStore } from "@/lib/workspace-tab-scroll"
import type { WorkspaceLayout } from "@/lib/workspace-layout"
import { ClientRail, RailDestinationRow, type RailDestination } from "./ClientRail"
import { CampaignRail } from "./CampaignRail"
import { clientPageRelationshipId } from "@/lib/client-page"
import { PhoneBottomBar } from "./PhoneBottomBar"
import { TodayLayoutProvider, useTodayWide, type TodayLayoutShell } from "./TodayLayout"
import { DockedCommunications, type DockedCommunicationsHandle } from "./DockedCommunications"
import { Button } from "@/components/ui/Button"
import { ListActionMenu } from "@/components/list/ListActionMenu"
import { nativeWorkspaceRoute } from "@/lib/workspace-native"
import { AccountMenu } from "@/components/account/AccountMenu"
import { Avatar } from "@/components/account/Avatar"
import { relationshipContextMatchesRoute } from "@/lib/relationship-context"
import { WorkspacePanelChrome } from "@/components/workspace/WorkspacePanelChrome"
import { WorkspaceBannerPending } from "@/components/admin/WorkspaceBannerPending"
import { LoadingOverlay } from "@/components/LoadingOverlay"
import { UnreadMessageCount } from "@/components/communications/UnreadMessageCount"
import type { WorkspaceCreateActionState } from "@/app/[workspaceSlug]/relationships/actions"
import { WorkspaceTabBridge } from "@/components/workspace/WorkspaceTabBridge"
import { WorkspaceSuccessNotice } from "@/components/workspace/WorkspaceSuccessNotice"
import { useWorkspaceSearch } from "@/components/workspace/useWorkspaceSearch"
import { WorkspaceSearchResults } from "@/components/workspace/WorkspaceSearchResults"
import type { WorkspaceSearchResult } from "@/lib/workspace-search"
import { WorkspaceTabOpeningState } from "@/components/workspace/WorkspaceTabOpeningState"
import { publishCommunicationReadProtocol, type CommunicationReadProtocol } from "@/lib/communications/read-protocol"
import { useCommunicationsUnread } from "@/components/communications/useCommunicationsUnread"
import { normalizeChatReadUpdate, publishChatRead } from "@/lib/communications/read-state"
import { invalidateUnreadSummary, unreadMessageEventKey } from "@/lib/communications/unread-broadcast"
import { publishWorkspaceTabActivity } from "@/lib/workspace-tab-activity"
import { WORKSPACE_TAB_VISIBILITY_EVENT } from "@/components/workspace/useWorkspaceTabActive"
import { createSupabaseBrowserClient } from "@/lib/supabase/browser"
import { ONBOARDING_BUILDER_WINDOW_SOURCE, openOnboardingBuilderWindow, type OnboardingBuilderWindowSignal } from "@/lib/onboarding-builder-window"
import { CAMPAIGNS_PANEL, canAccessPrivateWorkspacePanels, canAccessWorkspacePanel, canAccessWorkspaceUrl, WORKSPACE_PANELS, workspacePanelByKey, workspacePanelForUrl, workspacePanelHref, type WorkspacePanelKey } from "@/lib/workspace-panels"
import type { WorkspaceCapability } from "@/lib/workspace-capabilities"
import type { WorkspaceRole } from "@/lib/workspaces"
import { WORKSPACE_MEMBER_PROFILE_EVENT, WORKSPACE_MEMBER_PROFILE_MESSAGE_SOURCE } from "@/lib/workspace-member-profile"
import { parseWorkspaceDetailPreview, storeWorkspaceDetailPreview, type WorkspaceDetailPreview } from "@/lib/workspace-detail-preview"
import { focusedChatComposer, WORKSPACE_COMPOSER_FOCUS_EVENT, type WorkspaceComposerFocusEventDetail } from "@/lib/workspace-composer-viewport"
import { visibleWorkspacePresence, workspacePresenceRoster, workspacePresenceTopic, type WorkspacePresenceMember, type WorkspacePresencePayload, type WorkspacePresenceRosterMember, type WorkspacePresenceState } from "@/lib/workspace-presence"
import {
    flushWorkspaceAutosaves,
    checkpointWorkspaceAutosaves,
    captureWorkspaceAutosaveDepartureCheck,
    WORKSPACE_MUTATION_END,
    WORKSPACE_MUTATION_START,
    type WorkspaceMutationEventDetail,
} from "@/lib/workspace-mutations"
import {
    appendWorkspaceTabHistory,
    isWorkspaceOnboardingBuilderUrl,
    isReopenClosedTabShortcut,
    normalizeWorkspaceTabCustomTitle,
    normalizeWorkspaceUrl as normalizeWorkspaceRoute,
    orderWorkspaceTabsByStableIds,
    reorderWorkspaceTabs,
    insertWorkspaceTabAfter,
    workspaceTabToEvict,
    WORKSPACE_TAB_FRAME_NAME_PREFIX,
    WORKSPACE_TAB_FRAME_PARAM,
    WORKSPACE_TAB_MESSAGE_SOURCE,
    workspaceTabContextStorageKey,
    workspaceTabFrameMatchesUrl,
    workspaceTabRedirectMatches,
    workspaceTabHistoryStep,
    workspaceTabFrameUrl,
    workspaceTabIsCommunications,
    workspaceRouteCanShowRelationshipContext,
    workspaceRouteIsRecordDetail,
    workspaceTabTitleForUrl,
    workspaceTabDisplayTitle,
    workspaceTabRecordParent,
    type WorkspaceTabRecordTitle,
    type WorkspaceInitialTab,
    type WorkspaceTabFrameMessage,
    type WorkspaceTabParentMessage,
    type WorkspaceTabRelationshipContext,
} from "@/lib/workspace-tabs"
import { workspaceBreadcrumbParents, type WorkspaceBreadcrumbPart } from "@/lib/workspace-breadcrumb"
import { persistWorkspaceLaunchHint, workspaceLaunchUrlForRestore, type WorkspaceShellBootstrapTiming } from "@/lib/workspace-launch"
import { markWorkspaceLaunch, reportWorkspaceLaunch } from "@/lib/workspace-launch-performance"
import type { WorkspaceCreateTarget } from "@/components/workspace/WorkspaceCreateModal"

const WorkspaceMemberProfileModal = dynamic(() => import("@/components/workspace/WorkspaceMemberProfileModal").then((module) => module.WorkspaceMemberProfileModal))
const WorkspaceCreateModal = dynamic(() => import("@/components/workspace/WorkspaceCreateModal").then((module) => module.WorkspaceCreateModal))
const ShellRelationshipContextPanel = dynamic(() => import("@/components/workspace/ShellRelationshipContextPanel").then((module) => module.ShellRelationshipContextPanel))
/** Where a part of the Today breadcrumb leads: the Clients list, the active client's page, or a section above the page. */
type TodayCrumbTarget = "clients" | "client" | WorkspaceBreadcrumbPart
/** The one chat the Today layout docks beside the work: a client's conversation in the client column, or the Comms drawer. */
// The docked Comms panel: one client's conversation ("column", opened from that client's page), the conversation list
// ("drawer"), or one lead's text conversation ("lead", opened by Chat on a lead; shown wherever the person is, like the drawer).
type DockedChat = { place: "column"; relationshipId: string; title: string } | { place: "drawer" } | { place: "lead"; conversationId: string; title: string }

const sidebarStorageKey = "betelgeze:workspace-sidebar-open"
// Today layout: the sidebar shows names unless the person folded it. Its own key, so the tabbed layout's choice is kept.
const todaySidebarStorageKey = "betelgeze:workspace-names-sidebar"
const sidebarDrawerQuery = "(max-width: 767px)"
function subscribeSidebarDrawerQuery(onChange: () => void) {
    const query = window.matchMedia(sidebarDrawerQuery)
    query.addEventListener("change", onChange)
    return () => query.removeEventListener("change", onChange)
}
function getSidebarDrawerSnapshot() { return window.matchMedia(sidebarDrawerQuery).matches }
function getSidebarDrawerServerSnapshot() { return false }
const MAX_RESIDENT_WORKSPACE_FRAMES = 3
const MAX_OPEN_WORKSPACE_TABS = 8
const WORKSPACE_NAVIGATION_PROBE_MS = 8_000
type WorkspacePresenceChannel = ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]>

type WorkspaceTab = {
    id: string
    title: string
    customTitle?: string
    recordTitle?: WorkspaceTabRecordTitle
    url: string
    history: string[]
    historyIndex: number
    seenRevision: number
    detailPreview?: WorkspaceDetailPreview
}

type WorkspaceTabsState = {
    activeId: string
    mode?: "live"
    tabs: WorkspaceTab[]
}

type ClosedWorkspaceTab = {
    tab: WorkspaceTab
    index: number
    contextOpen?: boolean
}

type WorkspaceTabDragPreview = {
    left: number
    width: number
    title: string
    active: boolean
}

type WorkspaceTabContextStatus = {
    url?: string
    supported: boolean
    relationshipId: string | null
    context: WorkspaceTabRelationshipContext | null
}

type WorkspaceTabNavigationState = {
    status: "loading" | "error"
    requestedUrl: string
    error?: string
}

type Props = {
    workspace: { id: string; name: string; slug: string }
    initialWorkspaceUrl?: string
    initialTab: WorkspaceInitialTab
    communicationsReadProtocol?: CommunicationReadProtocol
    nativePanelsEnabled?: boolean
    /** Rollout selection for the redesigned shell; "tabs" renders today's shell. The "today" layout is not built yet. */
    layout?: WorkspaceLayout
    nativeBanner?: ReactNode
    launchServerTiming?: WorkspaceShellBootstrapTiming
    currentUserId: string
    username: string
    avatarSrc?: string | null
    workspaceRole: WorkspaceRole
    workspaceCapabilities: WorkspaceCapability[]
    /** Campaigns pilot (CAMPAIGNS_PILOT_USERS): adds Campaigns to the sidebar after Clients. */
    campaignsPilot?: boolean
    leaveAction: (formData: FormData) => void
    createRelationshipAction: (formData: FormData) => Promise<WorkspaceCreateActionState>
    createWorkItemAction: (formData: FormData) => Promise<WorkspaceCreateActionState>
    createAssetAction: (formData: FormData) => Promise<WorkspaceCreateActionState>
    createNoteAction: (formData: FormData) => Promise<WorkspaceCreateActionState>
    createOkrAction: (formData: FormData) => Promise<WorkspaceCreateActionState>
}

type CreationNotice = {
    label: string
    href: string
}

function WorkspaceLogo({ src, name, size = "md" }: { src?: string | null; name: string; size?: "sm" | "md" }) {
    // "sm" is the sidebar's 20px mark, the same size as a client's initials beneath it.
    const shape = size === "sm" ? "h-5 w-5 rounded-[5px]" : "h-9 w-9 rounded-full border border-neutral-700"
    if (src) {
        return <img src={src} alt={`${name} logo`} className={`${shape} shrink-0 bg-neutral-900 object-cover`} />
    }

    return <div aria-label={`${name} logo`} className={`flex ${shape} shrink-0 items-center justify-center ${size === "sm" ? "bg-neutral-100 text-[10px] text-neutral-950" : "bg-neutral-900 text-sm text-neutral-200"} font-semibold`}>{name.slice(0, 1).toUpperCase()}</div>
}

function WorkspaceMutationStatus({ state, error }: { state: "idle" | "saving" | "saved" | "error"; error?: string | null }) {
    if (state === "idle") return null
    const label = state === "saving" ? "Saving…" : state === "saved" ? "Saved" : "Action failed"
    return <span aria-live="polite" title={error ?? undefined} aria-label={state === "error" ? error || label : label} className={`hidden max-w-24 shrink-0 truncate text-[11px] md:inline ${state === "error" ? "text-red-300" : "text-neutral-500"}`}>{label}</span>
}

function WorkspacePresenceAvatars({ members: roster, state, error, onOpenProfile, max }: { members: WorkspacePresenceRosterMember[]; state: WorkspacePresenceState; error: string | null; onOpenProfile: (userId: string) => void; /** Today layout: show this many people (connected first) and summarise the rest as a count. */ max?: number }) {
    const ordered = max ? [...roster].sort((left, right) => Number(right.active) - Number(left.active)) : roster
    const members = max ? ordered.slice(0, max) : ordered
    const hidden = ordered.slice(members.length)
    if (!members.length) {
        if (state === "live") return null
        const label = state === "connecting" ? "Workspace presence connecting" : state === "reconnecting" ? "Workspace presence reconnecting" : error || "Workspace presence offline"
        return <span aria-label={label} title={label} className={`h-2.5 w-2.5 shrink-0 rounded-full ${state === "connecting" || state === "reconnecting" ? "animate-pulse bg-amber-400" : "bg-red-400"}`} />
    }
    return <div aria-label="Workspace team presence" className="flex shrink-0 items-center -space-x-1.5">
        {members.map((member, index) => <button data-icon-button type="button" key={member.id} onClick={() => onOpenProfile(member.id)} aria-label={`Open ${member.name} profile`} title={`${member.name} — ${member.active ? "Connected" : "Disconnected"}`} className="relative h-[30px] w-[30px] shrink-0 aspect-square overflow-hidden rounded-full border-2 border-neutral-950 bg-neutral-900 p-0 outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 md:h-7 md:w-7" style={{ zIndex: index + 1 }}>
            <span className={`block h-full w-full ${member.active ? "" : "grayscale opacity-35"}`}><Avatar src={member.avatarSrc} name={member.name} className="h-full w-full" /></span>
        </button>)}
        {hidden.length ? <span data-presence-more title={hidden.map(member => `${member.name} — ${member.active ? "Connected" : "Disconnected"}`).join("\n")} aria-label={`${hidden.length} more: ${hidden.map(member => member.name).join(", ")}`} className="relative flex h-[30px] min-w-[30px] shrink-0 items-center justify-center rounded-full border-2 border-neutral-950 bg-neutral-800 px-1.5 text-[11px] font-medium tabular-nums text-neutral-300">+{hidden.length}</span> : null}
        {state !== "live" ? <span aria-label="Workspace presence reconnecting" title={error || "Workspace presence reconnecting"} className="ml-2 h-2 w-2 animate-pulse rounded-full bg-amber-400" /> : null}
    </div>
}

function ArrowLeftIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><path d="m15 6-6 6 6 6" /></svg>
}

function ArrowRightIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><path d="m9 6 6 6-6 6" /></svg>
}

function MoreIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-current md:h-4 md:w-4"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
}

function ReloadIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><path d="M20 11a8 8 0 0 0-14.8-3" /><path d="M4 13a8 8 0 0 0 14.8 3" /><path d="M5 4v5h5" /><path d="M19 20v-5h-5" /></svg>
}

function SidebarIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M9 5v14" /></svg>
}

function ContextPanelIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M15 5v14" /></svg>
}

function SearchIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><circle cx="11" cy="11" r="6" /><path d="m16 16 4 4" /></svg>
}

function HomeIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><path d="m4 11 8-7 8 7" /><path d="M6 10v9h12v-9" /></svg>
}

function RelationshipsIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" /><path d="M16 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" /><path d="M3 21a5 5 0 0 1 10 0" /><path d="M12 21a5 5 0 0 1 9 0" /></svg>
}

function WorkIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><path d="M8 6h13" /><path d="M8 12h13" /><path d="M8 18h13" /><path d="m3 6 .8.8L5.5 5" /><path d="m3 12 .8.8 1.7-1.8" /><path d="m3 18 .8.8 1.7-1.8" /></svg>
}

function ConnectionsIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><path d="M8 12h8" /><path d="M10 8H7a4 4 0 0 0 0 8h3" /><path d="M14 8h3a4 4 0 0 1 0 8h-3" /></svg>
}

function AssetsIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8" cy="10" r="1.5" /><path d="m4 17 5-5 4 4 2-2 5 5" /></svg>
}

function NoteIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><path d="M6 3h9l3 3v15H6z" /><path d="M15 3v4h4M9 11h6M9 15h6" /></svg>
}

function OkrIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="m14 10 6-6" /><path d="M16 4h4v4" /></svg>
}

function LibraryIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><path d="M5 4v16" /><path d="M10 4v16" /><path d="m15 5 3-1 3 15-3 1-3-15Z" /></svg>
}

function BuilderIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><path d="M4 5h16v14H4z" /><path d="M8 9h8" /><path d="M8 13h5" /><path d="M17 12v5" /><path d="M14.5 14.5h5" /></svg>
}

function CommunicationsIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><path d="M5 7h14" /><path d="M5 12h9" /><path d="M5 17h6" /><path d="M4 4h16v11a3 3 0 0 1-3 3H9l-5 3V4Z" /></svg>
}

function LeadIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><path d="M4 19V5" /><path d="M4 19h16" /><path d="m7 15 4-4 3 3 5-7" /></svg>
}

function StaffIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><path d="M16 4.5a3 3 0 0 1 0 6" /><path d="M21 20c0-2.6-1.6-4.8-4-5.6" /></svg>
}

function CampaignsIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><path d="M4 10v4l11 4V6L4 10Z" /><path d="M15 8.5a4 4 0 0 1 0 7" /><path d="m7 15 1.2 4.5H11L10 16" /></svg>
}

function AdminIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><path d="M12 3 5 6v5c0 4.7 2.8 8 7 10 4.2-2 7-5.3 7-10V6l-7-3Z" /><path d="M9 12h6" /><path d="M12 9v6" /></svg>
}

function SettingsIcon() {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><circle cx="12" cy="12" r="3" /><path d="M12 3v3" /><path d="M12 18v3" /><path d="M3 12h3" /><path d="M18 12h3" /><path d="m5.6 5.6 2.1 2.1" /><path d="m16.3 16.3 2.1 2.1" /><path d="m18.4 5.6-2.1 2.1" /><path d="m7.7 16.3-2.1 2.1" /></svg>
}

function workspacePanelIcon(key: WorkspacePanelKey) {
    if (key === "relationships") return <RelationshipsIcon />
    if (key === "onboarding") return <HomeIcon />
    if (key === "fulfilment" || key === "queue") return <WorkIcon />
    if (key === "client-connections") return <ConnectionsIcon />
    if (key === "communications") return <CommunicationsIcon />
    if (key === "library") return <LibraryIcon />
    if (key === "onboarding-builder") return <BuilderIcon />
    if (key === "leadgen") return <LeadIcon />
    if (key === "admin") return <AdminIcon />
    if (key === "staff") return <StaffIcon />
    if (key === "campaigns") return <CampaignsIcon />
    return <SettingsIcon />
}

function createTabId() {
    return typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `tab-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function deferNavigationStateUpdate(update: () => void) {
    queueMicrotask(update)
}

function WorkspaceTabFrame({ tab, active, ready, assignRef, onLoad, readProtocol }: {
    tab: WorkspaceTab
    readProtocol: CommunicationReadProtocol
    active: boolean
    ready: boolean
    assignRef: (tabId: string, node: HTMLIFrameElement | null) => void
    onLoad: () => void
}) {
    const [src] = useState(() => workspaceTabFrameUrl(tab.url, tab.id, "http://localhost", readProtocol))
    const frameRef = useCallback((node: HTMLIFrameElement | null) => assignRef(tab.id, node), [assignRef, tab.id])

    return <iframe
        ref={frameRef}
        name={`${WORKSPACE_TAB_FRAME_NAME_PREFIX}${tab.id}`}
        src={src}
        aria-label={`${workspaceTabDisplayTitle(tab)} workspace tab`}
        hidden={!active}
        aria-hidden={!active}
        onLoad={onLoad}
        style={{ backgroundColor: "#0a0a0a", colorScheme: "dark", opacity: ready ? 1 : 0 }}
        className="absolute inset-0 h-full w-full border-0 bg-neutral-950"
    />
}

export function WorkspaceTopBarClient(props: Props) {
    const searchParams = useSearchParams()
    const tabId = searchParams.get(WORKSPACE_TAB_FRAME_PARAM)

    if (tabId) return <WorkspaceTabBridge tabId={tabId} workspaceSlug={props.workspace.slug} />
    return <WorkspaceTabsShell {...props} />
}

function WorkspaceTabsShell({ communicationsReadProtocol = "account-v1", workspace, initialWorkspaceUrl, initialTab: bootstrapTab, nativePanelsEnabled = false, layout = "tabs", nativeBanner, launchServerTiming, currentUserId, username, avatarSrc, workspaceRole, workspaceCapabilities, campaignsPilot = false, leaveAction, createRelationshipAction, createWorkItemAction, createAssetAction, createNoteAction, createOkrAction }: Props) {
    // Revalidation may supply a new launch ID. The mounted shell already owns
    // its tabs: changing this ID detaches frame refs and erases their readiness.
    const [initialTab] = useState(() => bootstrapTab)
    const protocolScope = `${workspace.id}:${currentUserId}`
    const [protocolPin, setProtocolPin] = useState({ scope: protocolScope, readProtocol: communicationsReadProtocol })
    if (protocolPin.scope !== protocolScope) setProtocolPin({ scope: protocolScope, readProtocol: communicationsReadProtocol })
    const readProtocol = protocolPin.scope === protocolScope ? protocolPin.readProtocol : communicationsReadProtocol
    useLayoutEffect(() => publishCommunicationReadProtocol({ workspaceId: workspace.id, workspaceSlug: workspace.slug, userId: currentUserId, readProtocol }), [currentUserId, readProtocol, workspace.id, workspace.slug])
    // Choose before mounting a chat document, then retain its renderer through
    // rotation/resizing. Mounting an iframe first would duplicate its bootstrap
    // and replacing a resident document would discard editor/selection state.
    const [mobileCommunicationsHost, setMobileCommunicationsHost] = useState<boolean | null>(null)
    useLayoutEffect(() => {
        let cancelled = false
        const mobile = window.matchMedia("(max-width: 1023px)").matches
        queueMicrotask(() => { if (!cancelled) setMobileCommunicationsHost(mobile) })
        return () => { cancelled = true }
    }, [])
    const usesNativeCommunications = useCallback((url: string) => mobileCommunicationsHost === true && Boolean(communicationsLocation(url, workspace.slug)), [mobileCommunicationsHost, workspace.slug])
    const online = useOnline()
    const pathname = usePathname()
    const searchParams = useSearchParams()
    const searchMenuId = useId()
    const desktopSearchRef = useRef<HTMLDivElement>(null)
    const desktopSearchInputRef = useRef<HTMLInputElement>(null)
    const mobileSearchRef = useRef<HTMLDivElement>(null)
    const mobileSearchInputRef = useRef<HTMLInputElement>(null)
    const mobileSearchTriggerRef = useRef<HTMLButtonElement>(null)
    const sidebarTransitionTimeout = useRef<number | null>(null)
    const activeTabIdRef = useRef(initialTab.id)
    const tabsRef = useRef<WorkspaceTab[]>([initialTab])
    const tabsBootstrappedRef = useRef(false)
    const shellRootRef = useRef<HTMLDivElement>(null)
    const syncComposerViewportRef = useRef<(() => void) | null>(null)
    const tabStripRef = useRef<HTMLDivElement>(null)
    const tabFrameOrderRef = useRef<string[]>([initialTab.id])
    const iframeRefs = useRef(new Map<string, HTMLIFrameElement>())
    const nativeRefs = useRef(new Map<string, NativeTabHandle>())
    const nativeNavigationSequence = useRef(0)
    const departureAbortRef = useRef<AbortController | null>(null)
    const warmAbortRef = useRef<AbortController | null>(null)
    const residentTabIdsRef = useRef<string[]>([initialTab.id])
    // Most recently activated first. Today layout only: picks which open destination to drop at the limit.
    const tabRecencyRef = useRef<string[]>([initialTab.id])
    const [shellStorage] = useState(() => createWorkspaceShellStorage(() => sessionStorage, () => console.warn("Workspace tab preferences could not be persisted on this device.")))
    const nativeMessageRef = useRef<(message: WorkspaceTabFrameMessage) => void>(() => {})
    const nativeState = useMemo(() => ({
        scope: `${currentUserId}:${workspace.id}`,
        cache: new WorkspaceRecordCache<NativePanelSnapshot>(),
        communications: new WorkspaceRecordCache<NativeCommunicationsSnapshot>(),
        scroll: new WorkspaceTabScrollStore(),
        performance: new WorkspaceNavigationPerformanceTracker(),
    }), [currentUserId, workspace.id])
    const nativeCache = nativeState.cache
    const communicationsCache = nativeState.communications
    const nativeScrollPositions = nativeState.scroll
    const nativeAccountScope = nativeState.scope
    const nativeAccountScopeRef = useRef(nativeAccountScope)
    const nativeNavigationPerformance = nativeState.performance
    const [clearedNativeAccount, setClearedNativeAccount] = useState<string | null>(null)
    const receiveNativeMessage = useCallback((message: WorkspaceTabFrameMessage) => nativeMessageRef.current(message), [])
    useLayoutEffect(() => {
        if (nativeAccountScopeRef.current === nativeAccountScope) return
        nativeAccountScopeRef.current = nativeAccountScope
        ++nativeNavigationSequence.current
        departureAbortRef.current?.abort()
        departureAbortRef.current = null
        warmAbortRef.current?.abort()
    }, [nativeAccountScope])
    const loadedTabIdsRef = useRef(new Set<string>())
    // An iframe's load event fires before its React effects have necessarily
    // installed WorkspaceTabBridge's message listener. Keep that distinction:
    // posting a navigation message in that window loses it and strands the
    // shell behind its loading overlay until the user tries again.
    const readyTabIdsRef = useRef(new Set<string>())
    const pendingNavigationRef = useRef(new Map<string, string>())
    const navigationFallbackRef = useRef(new Map<string, WorkspaceTab>())
    const navigationTimeoutRef = useRef(new Map<string, ReturnType<typeof createWorkspaceNavigationDeadline>>())
    const documentFrozenRef = useRef(false)
    const softNavigationFallbackRef = useRef(new Map<string, number>())
    const navigationErrorRef = useRef(new Map<string, string>())
    const closedTabsRef = useRef<ClosedWorkspaceTab[]>([])
    const canAddTabRef = useRef(true)
    const mutationRevisionRef = useRef(0)
    const mutationIdsByTabRef = useRef(new Map<string, Set<string>>())
    const presenceSessionIdRef = useRef("")
    const presenceChannelRef = useRef<WorkspacePresenceChannel | null>(null)
    const presenceStateRef = useRef<WorkspacePresenceState>("connecting")
    const tabButtonRefs = useRef(new Map<string, HTMLButtonElement>())
    const tabWarmTimeoutRef = useRef<number | null>(null)
    const tabWarmTargetRef = useRef("")
    const dragCleanupRef = useRef<(() => void) | null>(null)
    const dragStartedTabIdRef = useRef("")
    const suppressTabClickRef = useRef("")
    const tabTitleInputRef = useRef<HTMLInputElement>(null)
    const lastTouchTabTapRef = useRef({ tabId: "", time: 0 })
    const createIntentHandledRef = useRef("")
    const contextStatusByTabRef = useRef<Record<string, WorkspaceTabContextStatus>>({})
    const contextObstructedByTabRef = useRef<Record<string, boolean>>({})
    const creationNoticeTimeoutRef = useRef<number | null>(null)
    const shellSecondaryRequestedRef = useRef(false)
    const launchUsableReportedRef = useRef(false)
    const workspaceMembersRef = useRef<Array<{ id: string; name: string; avatarSrc: string | null }>>([
        { id: currentUserId, name: username, avatarSrc: avatarSrc ?? null },
    ])
    const presenceIdentityRef = useRef({ name: username, avatarSrc: avatarSrc ?? null })
    // Today layout: the sidebar shows names from the first paint; a stored fold is applied once storage is read.
    const [sidebarOpen, setSidebarOpen] = useState(layout === "today")
    // Below md the sidebar is a slide-in drawer (hidden when closed); from md up
    // it is a persistent rail that collapses to icons only.
    const sidebarIsDrawer = useSyncExternalStore(subscribeSidebarDrawerQuery, getSidebarDrawerSnapshot, getSidebarDrawerServerSnapshot)
    const [sidebarHydrated, setSidebarHydrated] = useState(false)
    const [sidebarTransitionEnabled, setSidebarTransitionEnabled] = useState(false)
    const [tabsHydrated, setTabsHydrated] = useState(false)
    const [loadedTabIds, setLoadedTabIds] = useState<Set<string>>(() => new Set())
    const [residentTabIds, setResidentTabIds] = useState<string[]>([initialTab.id])
    const [tabs, setTabs] = useState<WorkspaceTab[]>([initialTab])
    const [tabFrameOrder, setTabFrameOrder] = useState<string[]>([initialTab.id])
    const [activeTabId, setActiveTabId] = useState(initialTab.id)
    const [canAddTab, setCanAddTab] = useState(true)
    const [draggingTabId, setDraggingTabId] = useState<string | null>(null)
    const [tabDragPreview, setTabDragPreview] = useState<WorkspaceTabDragPreview | null>(null)
    const [editingTabId, setEditingTabId] = useState<string | null>(null)
    const [editingTabTitle, setEditingTabTitle] = useState("")
    const [mobileContextKey, setMobileContextKey] = useState<string | null>(null)
    // Today layout on a phone: the bottom bar's More menu.
    const [phoneMoreOpen, setPhoneMoreOpen] = useState(false)
    // Today layout, desktop only: the loaded chat frame of the docked Comms panel (at most one).
    const [dock, setDock] = useState<DockedChat | null>(null)
    // Bumped when a relationship is created, so the client rail reads its list again.
    const [clientRailRevision, setClientRailRevision] = useState(0)
    const [dockNotice, setDockNotice] = useState("")
    const dockHandleRef = useRef<DockedCommunicationsHandle>(null)
    // How the shell answers Chat from a client's framed page; set below, where docking is decided.
    const clientChatRef = useRef<(client: { id: string; title: string }) => void>(() => undefined)
    const leadChatRef = useRef<(lead: { conversationId: string; title: string }) => void>(() => undefined)
    const dockChangeRef = useRef(0)
    /** Replace or close the docked chat. The current one must first confirm its work is saved; otherwise it stays. */
    const changeDock = useCallback(async (next: DockedChat | null) => {
        const change = ++dockChangeRef.current
        setDockNotice("")
        const safe = await (dockHandleRef.current?.leave() ?? true)
        if (change !== dockChangeRef.current) return false
        if (!safe) { setDockNotice("This chat could not confirm that your message is saved. Send or clear it, then try again."); return false }
        // The confirmation and the unmount share one task, so nothing can be typed in between.
        flushSync(() => { setDock(next) })
        return true
    }, [])
    const [contextOpenByTab, setContextOpenByTab] = useState<Record<string, boolean>>({})
    const [contextStatusByTab, setContextStatusByTab] = useState<Record<string, WorkspaceTabContextStatus>>({})
    const [contextObstructedByTab, setContextObstructedByTab] = useState<Record<string, boolean>>({})
    const [routeLoadingTabId, setRouteLoadingTabId] = useState<string | null>(null)
    const [refreshingTabIds, setRefreshingTabIds] = useState<Set<string>>(() => new Set())
    const [navigationStateByTab, setNavigationStateByTab] = useState<Record<string, WorkspaceTabNavigationState>>({})
    const [backgroundMutationCounts, setBackgroundMutationCounts] = useState<Record<string, number>>({})
    const [backgroundMutationState, setBackgroundMutationState] = useState<"idle" | "saving" | "saved" | "error">("idle")
    const [backgroundMutationError, setBackgroundMutationError] = useState<string | null>(null)
    const [activeWorkspaceUsers, setActiveWorkspaceUsers] = useState<WorkspacePresenceMember[]>([])
    const [presenceState, setPresenceState] = useState<WorkspacePresenceState>("connecting")
    const [presenceError, setPresenceError] = useState<string | null>(null)
    const [query, setQuery] = useState("")
    const [searchOpen, setSearchOpen] = useState(false)
    const searchScope = JSON.stringify([currentUserId, workspace.id, workspace.slug, workspaceRole, [...workspaceCapabilities].sort()])
    const search = useWorkspaceSearch({ scope: searchScope, userId: currentUserId, workspaceId: workspace.id, workspaceSlug: workspace.slug, query, open: searchOpen })
    const invalidateSearch = search.invalidate
    const [searchShortcutLabel, setSearchShortcutLabel] = useState("Ctrl+J")
    const [createTarget, setCreateTarget] = useState<WorkspaceCreateTarget | null>(null)
    const [creationNotice, setCreationNotice] = useState<CreationNotice | null>(null)
    const [profileUserId, setProfileUserId] = useState<string | null>(null)
    const { count: communicationsUnreadCount, loaded: communicationsUnreadLoaded, stale: communicationsUnreadStale, invalidate: refreshCommunicationsUnread } = useCommunicationsUnread(
        workspace.id, workspace.slug, currentUserId, canAccessWorkspacePanel(workspacePanelByKey("communications"), workspaceRole, workspaceCapabilities), readProtocol,
    )
    const [workspaceLogoSrc, setWorkspaceLogoSrc] = useState<string | null>(null)
    const [email, setEmail] = useState("")
    const [workspaceMembers, setWorkspaceMembers] = useState<Array<{ id: string; name: string; avatarSrc: string | null }>>([
        { id: currentUserId, name: username, avatarSrc: avatarSrc ?? null },
    ])
    const [initialPanelReady, setInitialPanelReady] = useState(false)
    const startNativeNavigation = useCallback((href: string, operation: "navigation" | "tab_switch", tabId: string | null, source?: { tabId: string; sequence: number }) => {
        const url = normalizeWorkspaceRoute(href, workspace.slug, window.location.origin)
        const route = nativePanelsEnabled && clearedNativeAccount !== nativeAccountScope ? nativeWorkspaceRoute(url, workspace.slug) : null
        if (!route) { nativeNavigationPerformance.cancel(); return null }
        const cached = nativeCache.getSnapshot(nativePanelCacheKey(currentUserId, workspace.id, route.key)).data
        return nativeNavigationPerformance.begin(beginWorkspaceInteraction({ workspaceSlug: workspace.slug, operation, routeSection: route.kind, renderer: "native", cacheState: cached ? "memory" : "network", background: false }), url, tabId, source)
    }, [nativePanelsEnabled, clearedNativeAccount, nativeAccountScope, nativeCache, nativeNavigationPerformance, currentUserId, workspace.id, workspace.slug])
    const prepareNativeLeave = useCallback(async (options: { activateTabId?: string; closeTabId?: string; destination?: { tabId: string; url: string }; forceFrame?: string } = {}): Promise<false | ((commit: () => void) => boolean)> => {
        const sequence = ++nativeNavigationSequence.current
        const accountScope = nativeAccountScopeRef.current
        warmAbortRef.current?.abort()
        departureAbortRef.current?.abort()
        const controller = new AbortController()
        departureAbortRef.current = controller
        // A duplicated frame can have real HTML before its root receiver mounts.
        // Queue the latest destination until we can run the ordinary draft check.
        if (options.destination) {
            const { tabId, url } = options.destination
            const frame = iframeRefs.current.get(tabId)
            if (frame && !workspaceFrameDepartureReceiverReady(frame, tabId)) {
                const ready = await waitForWorkspaceFrameDepartureReceiver(frame, tabId, window, controller.signal)
                if (sequence !== nativeNavigationSequence.current || nativeAccountScopeRef.current !== accountScope || controller.signal.aborted || iframeRefs.current.get(tabId) !== frame) return false
                if (!ready) {
                    departureAbortRef.current = null
                    navigationErrorRef.current.set(tabId, url)
                    setNavigationStateByTab(current => ({ ...current, [tabId]: { status: "error", requestedUrl: url, error: "This tab is still starting. Please retry switching panels." } }))
                    return false
                }
            }
        }
        const residentSnapshot = residentTabIdsRef.current
        const departing = new Set<string>()
        if (options.closeTabId) departing.add(options.closeTabId)
        if (options.forceFrame) departing.add(options.forceFrame)
        if (options.activateTabId) for (const id of workspaceResidentEvictions(residentTabIdsRef.current, options.activateTabId, MAX_RESIDENT_WORKSPACE_FRAMES, options.closeTabId)) departing.add(id)
        if (options.destination) {
            const { tabId, url } = options.destination
            const frame = iframeRefs.current.get(tabId)
            if (frame && ((nativePanelsEnabled && nativeWorkspaceRoute(url, workspace.slug)) || usesNativeCommunications(url) || !workspaceFrameHasNavigationReceiver(frame, tabId))) departing.add(tabId)
        }
        const nativeDisplaced = [...departing].some((id) => nativeRefs.current.has(id)) || Boolean(options.destination && nativeRefs.current.has(options.destination.tabId) && tabsRef.current.find((tab) => tab.id === options.destination?.tabId)?.url !== options.destination.url)
        const nativeDeparture = nativeRefs.current.has(activeTabIdRef.current) || nativeDisplaced
        const ownerIds = new Set(departing)
        if (options.destination) ownerIds.add(options.destination.tabId)
        if (nativeRefs.current.has(activeTabIdRef.current)) ownerIds.add(activeTabIdRef.current)
        const ownerInventory = [...ownerIds].map((id) => {
            const native = nativeRefs.current.get(id)
            const frame = iframeRefs.current.get(id)
            return { id, frame, frameUnchanged: frame ? captureWorkspaceFrameIdentity(frame) : () => true, native: native?.owner ?? native }
        })
        const nativeCheck = nativeDeparture ? captureWorkspaceAutosaveDepartureCheck() : null
        controller.signal.addEventListener("abort", () => nativeCheck?.dispose(), { once: true })
        const frames = [...departing].flatMap((id) => {
            const frame = iframeRefs.current.get(id)
            return frame ? [frame] : []
        })
        const checks = [...departing].flatMap((id) => {
            const frame = iframeRefs.current.get(id)
            return frame ? [prepareWorkspaceFrameDeparture(frame, id, window, controller.signal)] : []
        })
        if (nativeDeparture) checks.push(flushWorkspaceAutosaves(1500, { navigation: true }))
        const safe = (await Promise.all(checks)).every(Boolean)
        if (sequence !== nativeNavigationSequence.current || nativeAccountScopeRef.current !== accountScope || controller.signal.aborted) { nativeCheck?.dispose(); return false }
        departureAbortRef.current = null
        const refuse = (): false => {
            nativeCheck?.dispose()
            setBackgroundMutationState("error")
            setBackgroundMutationError("A workspace tab could not confirm that its changes are safely saved. Keep it open and retry saving before leaving.")
            return false
        }
        if (!safe) return refuse()
        nativeCheck?.acknowledge()
        // Validation and the React commit share one task, so another input
        // cannot dirty a legacy owner between acknowledgement and unmount.
        return (commit) => {
            let committed = false
            const finish = () => {
                if (sequence !== nativeNavigationSequence.current || nativeAccountScopeRef.current !== accountScope || controller.signal.aborted) { nativeCheck?.dispose(); return }
                if ((options.activateTabId && residentTabIdsRef.current !== residentSnapshot) || ownerInventory.some((owner) => {
                    const native = nativeRefs.current.get(owner.id)
                    return iframeRefs.current.get(owner.id) !== owner.frame || !owner.frameUnchanged() || (native?.owner ?? native) !== owner.native
                })) { refuse(); return }
                const confirmed = frames.every((frame) => confirmWorkspaceFrameDeparture(frame)) && (!nativeCheck || nativeCheck.validate())
                nativeCheck?.dispose()
                if (!confirmed) { refuse(); return }
                commit()
                committed = true
            }
            if (frames.length || nativeDisplaced) flushSync(finish)
            else finish()
            return committed
        }
    }, [nativePanelsEnabled, workspace.slug, usesNativeCommunications])
    useEffect(() => () => { ++nativeNavigationSequence.current; departureAbortRef.current?.abort(); warmAbortRef.current?.abort() }, [])
    const defaultWorkspaceUrl = `/${workspace.slug}`
    const tabsStorageKey = `betelgeze:workspace-tabs:${workspace.slug}`
    const canOpenWorkspaceUrl = useCallback((value: string) => canAccessWorkspaceUrl(value, workspace.slug, workspaceRole, workspaceCapabilities), [workspace.slug, workspaceRole, workspaceCapabilities])
    const activateWorkspaceTab = useCallback((tabId: string) => {
        activeTabIdRef.current = tabId
        publishWorkspaceTabActivity(iframeRefs.current, tabId)
        for (const timeout of navigationTimeoutRef.current.values()) timeout.update()
        nativeNavigationPerformance.activate(tabId)
        setMobileContextKey(null)
        tabRecencyRef.current = [tabId, ...tabRecencyRef.current.filter((id) => id !== tabId)].slice(0, 16)
        const next = [tabId, ...residentTabIdsRef.current.filter((id) => id !== tabId)].slice(0, MAX_RESIDENT_WORKSPACE_FRAMES)
        residentTabIdsRef.current = next
        setResidentTabIds(next)
        setActiveTabId(tabId)
    }, [nativeNavigationPerformance])
    const warmWorkspaceTab = useCallback(async (tabId: string) => {
        const activeId = activeTabIdRef.current
        if (!tabId || tabId === activeId || departureAbortRef.current || !tabsRef.current.some((tab) => tab.id === tabId)) return
        const current = residentTabIdsRef.current
        if (current.includes(tabId)) return
        warmAbortRef.current?.abort()
        const controller = new AbortController()
        warmAbortRef.current = controller
        const ordered = [activeId, tabId, ...current].filter((id, index, values) => Boolean(id) && values.indexOf(id) === index)
        const evicted = ordered.slice(MAX_RESIDENT_WORKSPACE_FRAMES)
        const owners = evicted.map((id) => {
            const native = nativeRefs.current.get(id)
            const frame = iframeRefs.current.get(id)
            return { id, frame, frameUnchanged: frame ? captureWorkspaceFrameIdentity(frame) : () => true, native: native?.owner ?? native }
        })
        const safe = await Promise.all(evicted.map((id) => {
            const frame = iframeRefs.current.get(id)
            return frame ? prepareWorkspaceFrameDeparture(frame, id, window, controller.signal, true) : nativeRefs.current.has(id) ? checkpointWorkspaceAutosaves() : true
        }))
        if (controller.signal.aborted || !safe.every(Boolean) || residentTabIdsRef.current !== current || activeTabIdRef.current !== activeId || !tabsRef.current.some((tab) => tab.id === tabId)) return
        const commit = () => {
            if (owners.some((owner) => {
                const native = nativeRefs.current.get(owner.id)
                return iframeRefs.current.get(owner.id) !== owner.frame || !owner.frameUnchanged() || (native?.owner ?? native) !== owner.native
            })) return
            if (!evicted.every((id) => {
                const frame = iframeRefs.current.get(id)
                return frame ? confirmWorkspaceFrameDeparture(frame) : !nativeRefs.current.has(id) || checkpointWorkspaceAutosaves()
            })) return
            const next = ordered.slice(0, MAX_RESIDENT_WORKSPACE_FRAMES)
            residentTabIdsRef.current = next
            setResidentTabIds(next)
        }
        if (evicted.length) flushSync(commit)
        else commit()
    }, [])
    const cancelScheduledTabWarm = useCallback((tabId: string) => {
        if (tabWarmTargetRef.current !== tabId) return
        if (tabWarmTimeoutRef.current) window.clearTimeout(tabWarmTimeoutRef.current)
        tabWarmTimeoutRef.current = null
        tabWarmTargetRef.current = ""
    }, [])
    const scheduleTabWarm = useCallback((tabId: string) => {
        if (tabId === activeTabIdRef.current || residentTabIds.includes(tabId)) return
        if (tabWarmTimeoutRef.current) window.clearTimeout(tabWarmTimeoutRef.current)
        tabWarmTargetRef.current = tabId
        tabWarmTimeoutRef.current = window.setTimeout(() => {
            tabWarmTimeoutRef.current = null
            tabWarmTargetRef.current = ""
            warmWorkspaceTab(tabId)
        }, 60)
    }, [residentTabIds, warmWorkspaceTab])

    useEffect(() => {
        if (!tabsHydrated || tabs.length < 2 || !loadedTabIds.has(activeTabId)) return
        const activeIndex = tabs.findIndex((tab) => tab.id === activeTabId)
        if (activeIndex < 0) return
        const candidates = [tabs[activeIndex + 1], tabs[activeIndex - 1]].filter((tab): tab is WorkspaceTab => Boolean(tab))
        const candidate = candidates.find((tab) => !residentTabIds.includes(tab.id))
        if (!candidate) return
        const warm = () => warmWorkspaceTab(candidate.id)
        const requestIdle = window.requestIdleCallback
        if (typeof requestIdle === "function") {
            const idleId = requestIdle(warm, { timeout: 900 })
            return () => window.cancelIdleCallback(idleId)
        }
        const timeout = window.setTimeout(warm, 180)
        return () => window.clearTimeout(timeout)
    }, [activeTabId, loadedTabIds, residentTabIds, tabs, tabsHydrated, warmWorkspaceTab])

    useEffect(() => {
        const openFromEvent = (event: Event) => {
            const detail = (event as CustomEvent<{ userId?: string }>).detail
            if (detail?.userId && workspaceMembers.some((member) => member.id === detail.userId)) setProfileUserId(detail.userId)
        }
        const openFromFrame = (event: MessageEvent) => {
            if (event.origin !== window.location.origin || event.source === window) return
            const message = event.data as { source?: string; userId?: string } | null
            if (message?.source === WORKSPACE_MEMBER_PROFILE_MESSAGE_SOURCE && message.userId && workspaceMembers.some((member) => member.id === message.userId)) setProfileUserId(message.userId)
        }
        window.addEventListener(WORKSPACE_MEMBER_PROFILE_EVENT, openFromEvent)
        window.addEventListener("message", openFromFrame)
        return () => {
            window.removeEventListener(WORKSPACE_MEMBER_PROFILE_EVENT, openFromEvent)
            window.removeEventListener("message", openFromFrame)
        }
    }, [workspaceMembers])

    useEffect(() => {
        if (!initialPanelReady || shellSecondaryRequestedRef.current) return
        shellSecondaryRequestedRef.current = true
        const controller = new AbortController()
        void (async () => {
            let attempt = 0
            const retryDelays = [900, 3_000, 10_000, 30_000]
            while (!controller.signal.aborted) {
                try {
                    const response = await fetch(`/api/workspaces/${encodeURIComponent(workspace.slug)}/shell-secondary`, { signal: controller.signal })
                    const result = await response.json().catch(() => null) as { email?: string; workspaceLogoSrc?: string | null; workspaceMembers?: Array<{ id: string; name: string; avatarSrc: string | null }> } | null
                    if (!response.ok || !result) throw new Error("Could not load workspace shell details.")
                    if (typeof result.email === "string") setEmail(result.email)
                    if (typeof result.workspaceLogoSrc === "string") setWorkspaceLogoSrc(result.workspaceLogoSrc)
                    if (Array.isArray(result.workspaceMembers) && result.workspaceMembers.length) {
                        workspaceMembersRef.current = result.workspaceMembers
                        const currentMember = result.workspaceMembers.find((member) => member.id === currentUserId)
                        if (currentMember) presenceIdentityRef.current = { name: currentMember.name, avatarSrc: currentMember.avatarSrc }
                        setWorkspaceMembers(result.workspaceMembers)
                    }
                    return
                } catch {
                    if (controller.signal.aborted) return
                    const delay = retryDelays[Math.min(attempt, retryDelays.length - 1)]
                    attempt += 1
                    await new Promise((resolve) => window.setTimeout(resolve, delay))
                }
            }
        })()
        return () => controller.abort()
    }, [currentUserId, initialPanelReady, workspace.slug])

    useEffect(() => {
        if (!presenceSessionIdRef.current) presenceSessionIdRef.current = crypto.randomUUID()
        const heartbeat = () => void fetch(`/api/workspaces/${encodeURIComponent(workspace.slug)}/activity/presence`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ state: "heartbeat", sessionId: presenceSessionIdRef.current }),
            keepalive: true,
        }).catch(() => undefined)
        heartbeat()
        const interval = window.setInterval(heartbeat, 60_000)
        const onVisibility = () => { if (document.visibilityState === "visible") heartbeat() }
        document.addEventListener("visibilitychange", onVisibility)
        return () => { window.clearInterval(interval); document.removeEventListener("visibilitychange", onVisibility) }
    }, [workspace.slug])

    const normalizeWorkspaceUrl = useCallback((value: string) => {
        return normalizeWorkspaceRoute(value, workspace.slug, window.location.origin)
    }, [workspace.slug])

    const titleForUrl = useCallback((url: string) => {
        return workspaceTabTitleForUrl(url, workspace.slug)
    }, [workspace.slug])

    const routeCanShowRelationshipContext = useCallback((url: string) => {
        return workspaceRouteCanShowRelationshipContext(url, workspace.slug, window.location.origin)
    }, [workspace.slug])

    const saveTabsState = useCallback((nextTabs: WorkspaceTab[], nextActiveId: string) => {
        shellStorage.set(tabsStorageKey, JSON.stringify({ mode: "live", tabs: nextTabs, activeId: nextActiveId }))
        const active = nextTabs.find((tab) => tab.id === nextActiveId)
        if (active) {
            if ((nativePanelsEnabled || mobileCommunicationsHost) && `${window.location.pathname}${window.location.search}${window.location.hash}` !== active.url) {
                window.history.pushState({ ...window.history.state, betelgezeWorkspace: { tabId: active.id, url: active.url } }, "", active.url)
            }
            const restoreUrl = workspaceLaunchUrlForRestore(active.url, workspace.slug) ?? active.url
            const restoreTab = nextTabs.find((tab) => tab.url === restoreUrl) ?? active
            persistWorkspaceLaunchHint({ workspaceSlug: workspace.slug, tabId: restoreTab.id, url: restoreUrl })
        }
    }, [tabsStorageKey, workspace.slug, nativePanelsEnabled, mobileCommunicationsHost, shellStorage])

    useEffect(() => {
        if (!nativePanelsEnabled && !mobileCommunicationsHost) return
        const restore = async () => {
            const url = normalizeWorkspaceUrl(`${window.location.pathname}${window.location.search}${window.location.hash}`)
            if (!canOpenWorkspaceUrl(url)) return
            const previous = tabsRef.current.find((tab) => tab.id === activeTabIdRef.current)
            const intent = startNativeNavigation(url, "navigation", null)
            const storedId = window.history.state?.betelgezeWorkspace?.tabId
            const target = tabsRef.current.find((tab) => tab.id === storedId) ?? tabsRef.current.find((tab) => tab.url === url) ?? previous
            if (!target) { nativeNavigationPerformance.finish(intent, "aborted"); return }
            const departure = prepareNativeLeave({ activateTabId: target.id, destination: { tabId: target.id, url } })
            const departureSequence = nativeNavigationSequence.current
            const confirmDeparture = await departure
            if (!confirmDeparture) {
                nativeNavigationPerformance.finish(intent, "failed")
                if (previous && departureSequence === nativeNavigationSequence.current) window.history.replaceState(window.history.state, "", previous.url)
                return
            }
            const committed = confirmDeparture(() => {
                nativeNavigationPerformance.bind(intent, target.id)
                const knownIndex = target.history.lastIndexOf(url)
                const nextTabs = tabsRef.current.map((tab) => tab.id === target.id ? {
                    ...tab, url, title: titleForUrl(url),
                    ...(knownIndex >= 0 ? { historyIndex: knownIndex } : appendWorkspaceTabHistory(tab.history, tab.historyIndex, url)),
                } : tab)
                tabsRef.current = nextTabs
                activeTabIdRef.current = target.id
                setTabs(nextTabs)
                activateWorkspaceTab(target.id)
                saveTabsState(nextTabs, target.id)
            })
            if (!committed) {
                nativeNavigationPerformance.finish(intent, "failed")
                if (previous && departureSequence === nativeNavigationSequence.current) window.history.replaceState(window.history.state, "", previous.url)
                return
            }
        }
        const receive = () => { void restore() }
        window.addEventListener("popstate", receive)
        return () => window.removeEventListener("popstate", receive)
    }, [nativePanelsEnabled, mobileCommunicationsHost, normalizeWorkspaceUrl, canOpenWorkspaceUrl, prepareNativeLeave, titleForUrl, activateWorkspaceTab, saveTabsState, startNativeNavigation, nativeNavigationPerformance])

    const showCreationNotice = useCallback((notice: CreationNotice) => {
        if (creationNoticeTimeoutRef.current) window.clearTimeout(creationNoticeTimeoutRef.current)
        setCreationNotice(notice)
        creationNoticeTimeoutRef.current = window.setTimeout(() => {
            setCreationNotice(null)
            creationNoticeTimeoutRef.current = null
        }, 8400)
    }, [])

    useEffect(() => () => {
        if (creationNoticeTimeoutRef.current) window.clearTimeout(creationNoticeTimeoutRef.current)
    }, [])

    const updateTabForShellNavigation = useCallback((tabId: string, url: string, detailPreview?: WorkspaceDetailPreview) => {
        setTabs((existingTabs) => {
            let changed = false
            const updatedTabs = existingTabs.map((tab) => {
                if (tab.id !== tabId) return tab
                if (tab.url === url && tab.history[tab.historyIndex] === url && (!detailPreview || tab.detailPreview === detailPreview)) return tab
                const nextHistory = tab.history[tab.historyIndex] === url
                    ? { history: tab.history, historyIndex: tab.historyIndex }
                    : appendWorkspaceTabHistory(tab.history, tab.historyIndex, url)
                changed = true
                return { ...tab, url, title: titleForUrl(url), detailPreview: detailPreview ?? (tab.url === url ? tab.detailPreview : undefined), ...nextHistory }
            })
            if (changed) saveTabsState(updatedTabs, activeTabIdRef.current || tabId)
            return changed ? updatedTabs : existingTabs
        })
    }, [saveTabsState, titleForUrl])

    const completeTabNavigation = useCallback((tabId: string, confirmedUrl?: string) => {
        const failedUrl = navigationErrorRef.current.get(tabId)
        if (failedUrl && (!confirmedUrl || !workspaceNavigationReadyMatches(confirmedUrl, tabsRef.current.find((tab) => tab.id === tabId)?.url, pendingNavigationRef.current.get(tabId), failedUrl))) return
        const softFallback = softNavigationFallbackRef.current.get(tabId)
        if (softFallback) window.clearTimeout(softFallback)
        softNavigationFallbackRef.current.delete(tabId)
        const timeout = navigationTimeoutRef.current.get(tabId)
        timeout?.cancel()
        navigationTimeoutRef.current.delete(tabId)
        navigationFallbackRef.current.delete(tabId)
        navigationErrorRef.current.delete(tabId)
        setNavigationStateByTab((current) => {
            if (!(tabId in current)) return current
            const next = { ...current }
            delete next[tabId]
            return next
        })
    }, [])

    const beginTabNavigation = useCallback((tabId: string, url: string) => {
        if (tabId === activeTabIdRef.current) setMobileContextKey(null)
        navigationErrorRef.current.delete(tabId)
        const currentTab = tabsRef.current.find((tab) => tab.id === tabId)
        if (currentTab && !navigationFallbackRef.current.has(tabId)) {
            navigationFallbackRef.current.set(tabId, { ...currentTab, history: [...currentTab.history] })
        }
        const existingTimeout = navigationTimeoutRef.current.get(tabId)
        existingTimeout?.cancel()
        setNavigationStateByTab((current) => ({ ...current, [tabId]: { status: "loading", requestedUrl: url } }))
        const timeout = createWorkspaceNavigationDeadline(() => {
            if (pendingNavigationRef.current.get(tabId) !== url) return
            nativeNavigationPerformance.finishTarget(tabId, url, "timeout")
            pendingNavigationRef.current.delete(tabId)
            readyTabIdsRef.current.delete(tabId)
            navigationFallbackRef.current.delete(tabId)
            // A slow native read or frame transition can still finish. Never
            // restart the document or navigate back merely because time elapsed.
            if (tabId === activeTabIdRef.current) setRouteLoadingTabId(null)
            navigationTimeoutRef.current.delete(tabId)
            navigationErrorRef.current.set(tabId, url)
            setNavigationStateByTab((current) => ({
                ...current,
                [tabId]: { status: "error", requestedUrl: url, error: "This page took too long to load." },
            }))
        }, {
            isForeground: () => !documentFrozenRef.current && document.visibilityState === "visible" && activeTabIdRef.current === tabId,
            now: () => performance.now(),
            schedule: (callback, delay) => window.setTimeout(callback, delay),
            cancel: (timer) => window.clearTimeout(timer),
        })
        navigationTimeoutRef.current.set(tabId, timeout)
    }, [nativeNavigationPerformance])

    useEffect(() => {
        const navigationTimeouts = navigationTimeoutRef.current
        const softFallbacks = softNavigationFallbackRef.current
        const update = () => { for (const timeout of navigationTimeouts.values()) timeout.update() }
        const freeze = () => { documentFrozenRef.current = true; update() }
        const resume = () => { documentFrozenRef.current = false; update() }
        document.addEventListener("visibilitychange", update)
        document.addEventListener("freeze", freeze)
        document.addEventListener("resume", resume)
        window.addEventListener("pagehide", freeze)
        window.addEventListener("pageshow", resume)
        return () => {
            document.removeEventListener("visibilitychange", update)
            document.removeEventListener("freeze", freeze)
            document.removeEventListener("resume", resume)
            window.removeEventListener("pagehide", freeze)
            window.removeEventListener("pageshow", resume)
            for (const timeout of navigationTimeouts.values()) timeout.cancel()
            navigationTimeouts.clear()
            for (const timeout of softFallbacks.values()) window.clearTimeout(timeout)
            softFallbacks.clear()
        }
    }, [])

    const readTabsState = useCallback((currentUrl: string): WorkspaceTabsState => {
        try {
            const stored = shellStorage.get(tabsStorageKey)
            const parsed = stored ? JSON.parse(stored) as Partial<WorkspaceTabsState> : {}
            const storedTabs = Array.isArray(parsed.tabs)
                ? parsed.tabs.filter((tab) => Boolean(
                    tab && typeof tab.id === "string" && typeof tab.url === "string" && typeof tab.title === "string"
                )).map((tab) => {
                    const candidate = tab as Partial<WorkspaceTab> & Pick<WorkspaceTab, "id" | "title" | "url">
                    const url = normalizeWorkspaceUrl(candidate.url)
                    const history = Array.isArray(candidate.history) && candidate.history.every((entry) => typeof entry === "string") && candidate.history.length
                        ? candidate.history.map(normalizeWorkspaceUrl)
                        : [url]
                    const historyIndex = Number.isInteger(candidate.historyIndex)
                        ? Math.min(Math.max(candidate.historyIndex!, 0), history.length - 1)
                        : history.length - 1
                    return {
                        id: candidate.id,
                        title: titleForUrl(url),
                        customTitle: typeof candidate.customTitle === "string" ? normalizeWorkspaceTabCustomTitle(candidate.customTitle) ?? undefined : undefined,
                        recordTitle: typeof candidate.recordTitle?.url === "string" && typeof candidate.recordTitle?.title === "string"
                            ? { url: normalizeWorkspaceUrl(candidate.recordTitle.url), title: candidate.recordTitle.title.slice(0, 200), ...(typeof candidate.recordTitle.parent === "string" && candidate.recordTitle.parent ? { parent: candidate.recordTitle.parent.slice(0, 160) } : {}) } : undefined,
                        url,
                        history,
                        historyIndex,
                        seenRevision: typeof candidate.seenRevision === "number" && Number.isFinite(candidate.seenRevision) ? candidate.seenRevision : 0,
                        detailPreview: parseWorkspaceDetailPreview(candidate.detailPreview) ?? undefined,
                    }
                }).filter((tab) => canOpenWorkspaceUrl(tab.url)).map((tab) => {
                    const allowedHistory = tab.history.filter(canOpenWorkspaceUrl)
                    const history = allowedHistory.length ? allowedHistory : [tab.url]
                    const historyIndex = Math.min(tab.historyIndex, history.length - 1)
                    return { ...tab, history, historyIndex }
                })
                : []
            const freshTab = { id: createTabId(), url: currentUrl, title: titleForUrl(currentUrl), history: [currentUrl], historyIndex: 0, seenRevision: 0 }
            const tabsToUse = storedTabs.length ? storedTabs : [freshTab]
            const activeId = typeof parsed.activeId === "string" && tabsToUse.some((tab) => tab.id === parsed.activeId)
                ? parsed.activeId
                : tabsToUse[0].id
            const migratedTabs = parsed.mode === "live"
                ? tabsToUse
                : tabsToUse.map((tab) => tab.id === activeId ? { ...tab, url: currentUrl, title: titleForUrl(currentUrl), history: [currentUrl], historyIndex: 0 } : tab)
            return {
                activeId,
                mode: "live",
                tabs: migratedTabs,
            }
        } catch {
            const tab = { id: createTabId(), url: currentUrl, title: titleForUrl(currentUrl), history: [currentUrl], historyIndex: 0, seenRevision: 0 }
            return { activeId: tab.id, mode: "live", tabs: [tab] }
        }
    }, [canOpenWorkspaceUrl, normalizeWorkspaceUrl, tabsStorageKey, titleForUrl, shellStorage])

    useEffect(() => {
        const clear = (event: Event) => {
            const preserved = (event as CustomEvent<{ preservedUserId?: string }>).detail?.preservedUserId
            if (preserved !== currentUserId) {
                ++nativeNavigationSequence.current
                departureAbortRef.current?.abort()
                warmAbortRef.current?.abort()
                for (const timeout of navigationTimeoutRef.current.values()) timeout.cancel()
                navigationTimeoutRef.current.clear()
                pendingNavigationRef.current.clear()
                navigationErrorRef.current.clear()
                setClearedNativeAccount(nativeAccountScope)
                nativeNavigationPerformance.cancel()
                nativeCache.clear()
                communicationsCache.clear()
                nativeScrollPositions.clear()
            }
        }
        window.addEventListener("betelgeze:offline-account-clearing", clear)
        return () => { window.removeEventListener("betelgeze:offline-account-clearing", clear); nativeNavigationPerformance.cancel(); nativeCache.clear(); communicationsCache.clear(); nativeScrollPositions.clear() }
    }, [nativeCache, communicationsCache, nativeScrollPositions, nativeAccountScope, currentUserId, nativeNavigationPerformance])

    useEffect(() => {
        markWorkspaceLaunch("shell_hydrated_ms")
    }, [])

    useEffect(() => {
        activeTabIdRef.current = activeTabId
        for (const timeout of navigationTimeoutRef.current.values()) timeout.update()
    }, [activeTabId])

    useLayoutEffect(() => {
        tabsRef.current = tabs
    }, [tabs])

    useEffect(() => {
        const activeTab = tabs.find((tab) => tab.id === activeTabId)
        if (activeTab) document.title = `${workspaceTabDisplayTitle(activeTab)} | Betelgeze`
    }, [activeTabId, tabs])

    useEffect(() => {
        if (!editingTabId) return
        tabTitleInputRef.current?.focus()
        tabTitleInputRef.current?.select()
    }, [editingTabId])

    const postToTab = useCallback((tabId: string, message: Omit<WorkspaceTabParentMessage, "source" | "target" | "tabId">) => {
        const native = nativeRefs.current.get(tabId)
        if (native) { native.post(message); return true }
        const frame = iframeRefs.current.get(tabId)
        if (!frame?.contentWindow) return false
        const payload: WorkspaceTabParentMessage = {
            source: WORKSPACE_TAB_MESSAGE_SOURCE,
            target: "frame",
            tabId,
            ...message,
        }
        frame.contentWindow.postMessage(payload, window.location.origin)
        return true
    }, [])

    const assignTabFrameRef = useCallback((tabId: string, node: HTMLIFrameElement | null) => {
        if (node) {
            iframeRefs.current.set(tabId, node)
            // Native -> frame changes can retain the tab ID. Readiness belongs
            // to the document, not to the previous renderer at that ID.
            loadedTabIdsRef.current.delete(tabId)
            readyTabIdsRef.current.delete(tabId)
            setLoadedTabIds((current) => {
                if (!current.has(tabId)) return current
                const next = new Set(current)
                next.delete(tabId)
                return next
            })
            if (tabId === initialTab.id) markWorkspaceLaunch("initial_frame_mounted_ms")
            return
        }
        iframeRefs.current.delete(tabId)
        loadedTabIdsRef.current.delete(tabId)
        readyTabIdsRef.current.delete(tabId)
        setLoadedTabIds((current) => {
            if (!current.has(tabId)) return current
            const next = new Set(current)
            next.delete(tabId)
            return next
        })
        setRefreshingTabIds((current) => {
            if (!current.has(tabId)) return current
            const next = new Set(current)
            next.delete(tabId)
            return next
        })
    }, [initialTab.id])

    const assignNativeTabRef = useCallback((tabId: string, handle: NativeTabHandle | null) => {
        if (handle) nativeRefs.current.set(tabId, handle)
        else nativeRefs.current.delete(tabId)
    }, [])

    const markTabFrameReady = useCallback((tabId: string) => {
        loadedTabIdsRef.current.add(tabId)
        setLoadedTabIds((current) => {
            if (current.has(tabId)) return current
            const next = new Set(current)
            next.add(tabId)
            return next
        })
    }, [])

    const reportInitialPanelReady = useCallback((tabId: string) => {
        if (tabId !== initialTab.id || launchUsableReportedRef.current) return
        launchUsableReportedRef.current = true
        markWorkspaceLaunch("panel_ready_ms")
        setInitialPanelReady(true)
        reportWorkspaceLaunch({
            stage: "usable",
            workspaceSlug: workspace.slug,
            initialUrl: initialTab.url,
            serverTiming: launchServerTiming,
        })
    }, [initialTab.id, initialTab.url, launchServerTiming, workspace.slug])

    const ensureTabFrameLocation = useCallback((tabId: string, url: string, mode: "assign" | "replace" = "assign", force = false) => {
        if (nativeRefs.current.has(tabId)) return false
        const frame = iframeRefs.current.get(tabId)
        if (!frame?.contentWindow) return false
        const target = workspaceTabFrameUrl(url, tabId, window.location.origin, readProtocol)

        try {
            if (!force && workspaceTabFrameMatchesUrl(frame.contentWindow.location.href, url, tabId, window.location.origin)) return false
            readyTabIdsRef.current.delete(tabId)
            if (mode === "replace") frame.contentWindow.location.replace(target)
            else frame.contentWindow.location.assign(target)
        } catch {
            // The workspace frame is same-origin in normal operation. Keep a
            // src fallback so an unexpected intermediate document cannot
            // leave shell state and visible tab content permanently split.
            frame.src = target
        }
        return true
    }, [readProtocol])

    const scheduleSoftNavigationFallback = useCallback((tabId: string, url: string) => {
        const existing = softNavigationFallbackRef.current.get(tabId)
        if (existing) window.clearTimeout(existing)
        const timeout = window.setTimeout(() => {
            softNavigationFallbackRef.current.delete(tabId)
            if (pendingNavigationRef.current.get(tabId) === url) postToTab(tabId, { type: "probe" })
        }, WORKSPACE_NAVIGATION_PROBE_MS)
        softNavigationFallbackRef.current.set(tabId, timeout)
    }, [postToTab])

    const requestTabFrameNavigation = useCallback((tabId: string, url: string, mode: "assign" | "replace" = "assign") => {
        const messageType = mode === "replace" ? "traverse" : "navigate"
        const frame = iframeRefs.current.get(tabId)
        const receiverAvailable = nativeRefs.current.has(tabId) || (frame && workspaceFrameHasNavigationReceiver(frame, tabId))
        if (receiverAvailable && postToTab(tabId, { type: messageType, url })) {
            readyTabIdsRef.current.delete(tabId)
            // Recover a missed acknowledgement without aborting the stream.
            scheduleSoftNavigationFallback(tabId, url)
            return
        }

        // A loading frame may not have a live message listener. The host owns
        // the desired route, so cancel the stale document load directly.
        ensureTabFrameLocation(tabId, url, mode)
    }, [ensureTabFrameLocation, postToTab, scheduleSoftNavigationFallback])

    useEffect(() => {
        if (tabsBootstrappedRef.current) return
        tabsBootstrappedRef.current = true
        const query = searchParams.toString()
        const current = normalizeWorkspaceUrl(initialWorkspaceUrl ?? `${pathname}${query ? `?${query}` : ""}`)
        const stored = readTabsState(current)
        const storedActive = stored.tabs.find((tab) => tab.id === stored.activeId) ?? stored.tabs[0]
        const matchingInitial = stored.tabs.find((tab) => tab.id === initialTab.id)
            ?? stored.tabs.find((tab) => tab.url === initialTab.url)
        const replacedTabId = matchingInitial?.id ?? storedActive?.id
        const adoptedActive = matchingInitial
            ? { ...matchingInitial, id: initialTab.id, url: initialTab.url, title: titleForUrl(initialTab.url) }
            : initialTab
        const adoptedTabs = stored.tabs.length
            ? stored.tabs
                .map((tab) => tab.id === replacedTabId ? adoptedActive : tab)
                .filter((tab, index, values) => values.findIndex((candidate) => candidate.id === tab.id) === index)
            : [initialTab]
        const tabsToUse = adoptedTabs.length ? adoptedTabs : [initialTab]
        activeTabIdRef.current = initialTab.id
        tabsRef.current = tabsToUse
        tabFrameOrderRef.current = tabsToUse.map((tab) => tab.id)
        mutationRevisionRef.current = Math.max(0, ...tabsToUse.map((tab) => tab.seenRevision))
        saveTabsState(tabsToUse, initialTab.id)
        deferNavigationStateUpdate(() => {
            activateWorkspaceTab(initialTab.id)
            setTabs(tabsToUse)
            setTabFrameOrder(tabsToUse.map((tab) => tab.id))
            setTabsHydrated(true)
        })
    }, [activateWorkspaceTab, initialTab, initialWorkspaceUrl, normalizeWorkspaceUrl, pathname, readTabsState, saveTabsState, searchParams, titleForUrl])

    const setTabContextOpen = useCallback((tabId: string, open: boolean) => {
        shellStorage.set(workspaceTabContextStorageKey(workspace.slug, tabId), open ? "true" : "false")
        setContextOpenByTab((current) => current[tabId] === open ? current : { ...current, [tabId]: open })
        postToTab(tabId, { type: "context-set", open })
    }, [postToTab, workspace.slug, shellStorage])

    const setTabContextStatus = useCallback((tabId: string, status: WorkspaceTabContextStatus) => {
        contextStatusByTabRef.current = { ...contextStatusByTabRef.current, [tabId]: status }
        setContextStatusByTab((current) => {
            const existing = current[tabId]
            if (existing?.url === status.url && existing?.supported === status.supported && existing.relationshipId === status.relationshipId && existing.context === status.context) return current
            return { ...current, [tabId]: status }
        })
    }, [])

    const reopenClosedTab = useCallback(async () => {
        if (!canAddTabRef.current) return false
        const closed = closedTabsRef.current.at(-1)
        if (!closed) return false
        const confirmDeparture = await prepareNativeLeave({ activateTabId: closed.tab.id })
        if (!confirmDeparture) return false
        const committed = confirmDeparture(() => {
            closedTabsRef.current.pop()

            const previousTabId = activeTabIdRef.current
            const restoredTab = { ...closed.tab, seenRevision: mutationRevisionRef.current }
            shellStorage.set(workspaceTabContextStorageKey(workspace.slug, restoredTab.id), closed.contextOpen === false ? "false" : "true")
            if (!tabFrameOrderRef.current.includes(restoredTab.id)) {
                tabFrameOrderRef.current.push(restoredTab.id)
                setTabFrameOrder([...tabFrameOrderRef.current])
            }
            loadedTabIdsRef.current.delete(closed.tab.id)
            readyTabIdsRef.current.delete(closed.tab.id)
            pendingNavigationRef.current.delete(closed.tab.id)
            setLoadedTabIds(new Set(loadedTabIdsRef.current))
            const existingTabs = tabsRef.current
            const insertionIndex = Math.min(Math.max(closed.index, 0), existingTabs.length)
            const nextTabs = [
                ...existingTabs.slice(0, insertionIndex),
                restoredTab,
                ...existingTabs.slice(insertionIndex),
            ]
            tabsRef.current = nextTabs
            activeTabIdRef.current = restoredTab.id
            setTabs(nextTabs)
            activateWorkspaceTab(restoredTab.id)
            saveTabsState(nextTabs, restoredTab.id)
            window.requestAnimationFrame(() => postToTab(previousTabId, { type: "activate", active: false, refresh: false }))
        })
        if (!committed) return false
        return committed
    }, [activateWorkspaceTab, postToTab, saveTabsState, prepareNativeLeave, shellStorage, workspace.slug])

    /** Forget everything the shell holds for a destination that is leaving the open set (closed, or dropped at the limit). */
    const discardWorkspaceTabState = useCallback((tabId: string) => {
        tabFrameOrderRef.current = tabFrameOrderRef.current.filter((id) => id !== tabId)
        setTabFrameOrder([...tabFrameOrderRef.current])
        residentTabIdsRef.current = residentTabIdsRef.current.filter((id) => id !== tabId)
        shellStorage.remove(workspaceTabContextStorageKey(workspace.slug, tabId))
        setContextOpenByTab((current) => {
            const next = { ...current }
            delete next[tabId]
            return next
        })
        loadedTabIdsRef.current.delete(tabId)
        readyTabIdsRef.current.delete(tabId)
        pendingNavigationRef.current.delete(tabId)
        const navigationTimeout = navigationTimeoutRef.current.get(tabId)
        navigationTimeout?.cancel()
        navigationTimeoutRef.current.delete(tabId)
        const softFallback = softNavigationFallbackRef.current.get(tabId)
        if (softFallback) window.clearTimeout(softFallback)
        softNavigationFallbackRef.current.delete(tabId)
        navigationFallbackRef.current.delete(tabId)
        navigationErrorRef.current.delete(tabId)
        mutationIdsByTabRef.current.delete(tabId)
        setLoadedTabIds(new Set(loadedTabIdsRef.current))
        setRouteLoadingTabId((current) => current === tabId ? null : current)
        setRefreshingTabIds((current) => {
            if (!current.has(tabId)) return current
            const next = new Set(current)
            next.delete(tabId)
            return next
        })
        setNavigationStateByTab((current) => {
            if (!(tabId in current)) return current
            const next = { ...current }
            delete next[tabId]
            return next
        })
        setBackgroundMutationCounts((current) => {
            if (!(tabId in current)) return current
            const next = { ...current }
            delete next[tabId]
            return next
        })
        delete contextStatusByTabRef.current[tabId]
        delete contextObstructedByTabRef.current[tabId]
        setContextStatusByTab((current) => {
            if (!(tabId in current)) return current
            const next = { ...current }
            delete next[tabId]
            return next
        })
        setContextObstructedByTab((current) => {
            if (!(tabId in current)) return current
            const next = { ...current }
            delete next[tabId]
            return next
        })
        tabRecencyRef.current = tabRecencyRef.current.filter((id) => id !== tabId)
    }, [shellStorage, workspace.slug])

    const openWorkspaceTab = useCallback(async (href: string, detailPreview?: WorkspaceDetailPreview, sourceTabId?: string) => {
        const intent = startNativeNavigation(href, "navigation", null)
        const url = normalizeWorkspaceUrl(href)
        const openTabs = tabsRef.current
        const alreadyOpen = openTabs.find((tab) => tab.url === url)
        // Today layout at the limit: drop the least recently used destination that is not mounted, instead of replacing
        // the one in front of the person. The tabbed layout keeps its rule, because its tabs are visible and theirs to close.
        const evictTabId = layout === "today" && !alreadyOpen && openTabs.length >= MAX_OPEN_WORKSPACE_TABS
            ? workspaceTabToEvict(openTabs.map((tab) => tab.id), tabRecencyRef.current, [activeTabIdRef.current, ...residentTabIdsRef.current])
            : null
        const requestedTabId = alreadyOpen?.id ?? (openTabs.length >= MAX_OPEN_WORKSPACE_TABS && !evictTabId ? activeTabIdRef.current : createTabId())
        const confirmDeparture = await prepareNativeLeave({ activateTabId: requestedTabId, closeTabId: evictTabId ?? undefined, destination: { tabId: requestedTabId, url } })
        if (!confirmDeparture) { nativeNavigationPerformance.finish(intent, "failed"); return }
        const committed = confirmDeparture(() => {
            if (detailPreview) storeWorkspaceDetailPreview(url, detailPreview)
            const currentTabs = tabsRef.current
            const existingTab = currentTabs.find((tab) => tab.url === url)
            const previousTabId = activeTabIdRef.current

            if (existingTab) {
                if (existingTab.id === previousTabId) { nativeNavigationPerformance.finish(intent, "aborted"); return }
                nativeNavigationPerformance.bind(intent, existingTab.id)
                const refresh = existingTab.seenRevision < mutationRevisionRef.current
                const nextTabs = currentTabs.map((tab) => tab.id === existingTab.id
                    ? { ...tab, seenRevision: refresh ? mutationRevisionRef.current : tab.seenRevision, detailPreview: detailPreview ?? tab.detailPreview }
                    : tab)
                tabsRef.current = nextTabs
                activeTabIdRef.current = existingTab.id
                setTabs(nextTabs)
                activateWorkspaceTab(existingTab.id)
                saveTabsState(nextTabs, existingTab.id)
                window.requestAnimationFrame(() => {
                    postToTab(previousTabId, { type: "activate", active: false, refresh: false })
                    postToTab(existingTab.id, { type: "activate", active: true, refresh })
                    postToTab(existingTab.id, { type: "probe" })
                })
                return
            }

            // Re-checked inside the commit: the destination chosen before the departure check must still be unmounted.
            const evictable = evictTabId !== null && evictTabId !== previousTabId && !residentTabIdsRef.current.includes(evictTabId)
                && !iframeRefs.current.has(evictTabId) && !nativeRefs.current.has(evictTabId) && currentTabs.some((tab) => tab.id === evictTabId)
            if (currentTabs.length >= MAX_OPEN_WORKSPACE_TABS && !evictable) {
                const tabId = activeTabIdRef.current
                // The departure check covered dropping evictTabId, not navigating the active destination: do nothing
                // rather than leave it unchecked. The person's next click plans again from the current state.
                if (!tabId || evictTabId !== null) { nativeNavigationPerformance.finish(intent, "aborted"); return }
                nativeNavigationPerformance.bind(intent, tabId)
                beginTabNavigation(tabId, url)
                updateTabForShellNavigation(tabId, url, detailPreview)
                pendingNavigationRef.current.set(tabId, url)
                requestTabFrameNavigation(tabId, url)
                return
            }

            const tab: WorkspaceTab = {
                id: requestedTabId,
                title: titleForUrl(url),
                url,
                history: [url],
                historyIndex: 0,
                seenRevision: mutationRevisionRef.current,
                detailPreview,
            }
            const retainedTabs = evictable && currentTabs.length >= MAX_OPEN_WORKSPACE_TABS ? currentTabs.filter((candidate) => candidate.id !== evictTabId) : currentTabs
            if (retainedTabs !== currentTabs && evictTabId) discardWorkspaceTabState(evictTabId)
            const nextTabs = insertWorkspaceTabAfter(retainedTabs, tab, sourceTabId ?? previousTabId)
            nativeNavigationPerformance.bind(intent, tab.id)
            tabFrameOrderRef.current.push(tab.id)
            setTabFrameOrder([...tabFrameOrderRef.current])
            tabsRef.current = nextTabs
            activeTabIdRef.current = tab.id
            setTabs(nextTabs)
            activateWorkspaceTab(tab.id)
            shellStorage.set(workspaceTabContextStorageKey(workspace.slug, tab.id), "true")
            setContextOpenByTab((current) => ({ ...current, [tab.id]: true }))
            saveTabsState(nextTabs, tab.id)
            window.requestAnimationFrame(() => postToTab(previousTabId, { type: "activate", active: false, refresh: false }))
        })
        if (!committed) { nativeNavigationPerformance.finish(intent, "failed"); return }
    }, [activateWorkspaceTab, beginTabNavigation, normalizeWorkspaceUrl, postToTab, requestTabFrameNavigation, saveTabsState, titleForUrl, updateTabForShellNavigation, workspace.slug, prepareNativeLeave, startNativeNavigation, nativeNavigationPerformance, shellStorage, layout, discardWorkspaceTabState])

    useEffect(() => {
        function openPortalledDetail(event: MouseEvent) {
            if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            const target = event.target
            if (!(target instanceof Element)) return
            const anchor = target.closest("a[data-workspace-detail-preview]") as HTMLAnchorElement | null
            if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return
            const destination = new URL(anchor.href, window.location.href)
            if (destination.origin !== window.location.origin) return
            const nextUrl = `${destination.pathname}${destination.search}${destination.hash}`
            if (!workspaceRouteIsRecordDetail(nextUrl, workspace.slug, window.location.origin)) return
            const detailPreview = parseWorkspaceDetailPreview(anchor.getAttribute("data-workspace-detail-preview"))
            event.preventDefault()
            openWorkspaceTab(nextUrl, detailPreview ?? undefined)
        }

        document.addEventListener("click", openPortalledDetail, true)
        return () => document.removeEventListener("click", openPortalledDetail, true)
    }, [openWorkspaceTab, workspace.slug])

    const traverseHistory = useCallback(async (step: -1 | 1) => {
        const tabId = activeTabIdRef.current
        const currentTabs = tabsRef.current
        const tab = currentTabs.find((candidate) => candidate.id === tabId)
        if (!tab) return
        const destination = workspaceTabHistoryStep(tab.history, tab.historyIndex, step)
        if (!destination) return
        const intent = startNativeNavigation(destination.url, "navigation", tabId)
        const confirmDeparture = await prepareNativeLeave({ destination: { tabId, url: destination.url } })
        if (!confirmDeparture) { nativeNavigationPerformance.finish(intent, "failed"); return }
        const committed = confirmDeparture(() => {
            const latestTabs = tabsRef.current
            const latestTab = latestTabs.find((candidate) => candidate.id === tabId)
            const latestDestination = latestTab && workspaceTabHistoryStep(latestTab.history, latestTab.historyIndex, step)
            if (latestDestination?.url !== destination.url || latestDestination.historyIndex !== destination.historyIndex) { nativeNavigationPerformance.finish(intent, "aborted"); return }

            beginTabNavigation(tabId, destination.url)
            const nextTabs = latestTabs.map((candidate) => candidate.id === tabId
                ? { ...candidate, url: destination.url, title: titleForUrl(destination.url), historyIndex: destination.historyIndex }
                : candidate)
            tabsRef.current = nextTabs
            setTabs(nextTabs)
            saveTabsState(nextTabs, tabId)
            pendingNavigationRef.current.set(tabId, destination.url)
            requestTabFrameNavigation(tabId, destination.url, "replace")
        })
        if (!committed) { nativeNavigationPerformance.finish(intent, "failed"); return }
    }, [prepareNativeLeave, beginTabNavigation, titleForUrl, saveTabsState, requestTabFrameNavigation, startNativeNavigation, nativeNavigationPerformance])

    const openCreate = useCallback((target: WorkspaceCreateTarget) => {
        if (target === "relationship" && !canAccessWorkspacePanel(workspacePanelByKey("relationships"), workspaceRole, workspaceCapabilities)) return
        if ((target === "work-item" || target === "asset" || target === "note") && !canAccessPrivateWorkspacePanels(workspaceRole)) return
        if (target === "okr" && !canAccessPrivateWorkspacePanels(workspaceRole)) return
        window.dispatchEvent(new CustomEvent("betelgeze:dropdown-open", { detail: "workspace-create" }))
        setCreateTarget(target)
    }, [workspaceRole, workspaceCapabilities])

    const prepareNativePanelNavigation = useCallback((request: NativeTabNavigationRequest): NativeTabNavigationCommit | null => {
        const source = nativeRefs.current.get(request.tabId)
        const sourceOwner = source?.owner ?? source
        const destination = new URL(request.url, window.location.origin)
        const currentSource = () => {
            const current = nativeRefs.current.get(request.tabId)
            return Boolean(source && (current?.owner ?? current) === sourceOwner && activeTabIdRef.current === request.tabId && tabsRef.current.find((tab) => tab.id === request.tabId)?.url === request.sourceUrl && request.userId === currentUserId && request.workspaceId === workspace.id && nativeAccountScopeRef.current === nativeAccountScope && clearedNativeAccount !== nativeAccountScope)
        }
        if (!currentSource() || destination.origin !== window.location.origin || !destination.pathname.startsWith(`/${workspace.slug}/`)) return null
        const url = normalizeWorkspaceUrl(request.url)
        if (url === request.sourceUrl) return null
        const creation = !request.replace ? destination.searchParams.get("create") : null
        const createTarget = creation === "relationship" || creation === "work-item" || creation === "asset" || creation === "note" || creation === "okr" ? creation : null
        const sequence = createTarget ? nativeNavigationSequence.current : ++nativeNavigationSequence.current
        if (!createTarget) {
            departureAbortRef.current?.abort()
            departureAbortRef.current = null
            warmAbortRef.current?.abort()
        }
        let consumed = false
        return (validate) => {
            if (consumed) return false
            consumed = true
            let committed = false
            const commit = () => {
                if (sequence !== nativeNavigationSequence.current || !currentSource() || !validate()) return
                if (createTarget) {
                    openCreate(createTarget)
                    nativeNavigationPerformance.finishSource(request.tabId, request.intentSequence, "aborted")
                    committed = true
                    return
                }
                beginTabNavigation(request.tabId, url)
                pendingNavigationRef.current.set(request.tabId, url)
                const nextTabs = tabsRef.current.map((tab) => {
                    if (tab.id !== request.tabId) return tab
                    if (!request.replace) return { ...tab, url, title: titleForUrl(url), ...appendWorkspaceTabHistory(tab.history, tab.historyIndex, url) }
                    const history = [...tab.history]
                    history[tab.historyIndex] = url
                    return { ...tab, url, title: titleForUrl(url), history }
                })
                tabsRef.current = nextTabs
                setTabs(nextTabs)
                saveTabsState(nextTabs, activeTabIdRef.current)
                readyTabIdsRef.current.delete(request.tabId)
                if (!request.replace) scheduleSoftNavigationFallback(request.tabId, url)
                committed = true
            }
            if (createTarget) commit()
            else flushSync(commit)
            return committed
        }
    }, [beginTabNavigation, clearedNativeAccount, currentUserId, nativeAccountScope, nativeNavigationPerformance, normalizeWorkspaceUrl, openCreate, saveTabsState, scheduleSoftNavigationFallback, titleForUrl, workspace.id, workspace.slug])

    useLayoutEffect(() => {
        // Install the receiver before child passive commit acknowledgements;
        // a hidden document may never reach their later paint acknowledgement.
        function receiveFrameMessage(event: MessageEvent<WorkspaceTabFrameMessage>, native = false) {
            if (event.origin !== window.location.origin) return
            const message = event.data
            if (message?.source !== WORKSPACE_TAB_MESSAGE_SOURCE || message.target !== "host") return
            const frame = iframeRefs.current.get(message.tabId)
            if (native ? !nativeRefs.current.has(message.tabId) : !frame || event.source !== frame.contentWindow) return
            // Native route replacement uses its captured in-process commit
            // capability. Message transport must not remain a second bypass.
            if (native && (message.type === "navigation-start" || message.type === "location-replace")) return

            if (native && message.type === "navigation-intent" && message.url && typeof message.intentSequence === "number") {
                if (message.tabId !== activeTabIdRef.current) return
                const url = normalizeWorkspaceUrl(message.url)
                const source = { tabId: message.tabId, sequence: message.intentSequence }
                // Canonical redirects are part of the original navigation.
                // They must not restart its clock after the first loader.
                if (message.replace && nativeWorkspaceRoute(url, workspace.slug) && nativeNavigationPerformance.retarget(message.tabId, url, source)) return
                startNativeNavigation(url, "navigation", message.tabId, source)
                return
            }
            if (native && message.type === "navigation-intent-end" && typeof message.intentSequence === "number") {
                nativeNavigationPerformance.finishSource(message.tabId, message.intentSequence, message.interactionOutcome === "failed" ? "failed" : "aborted")
                return
            }
            if (native && message.type === "meaningful-ready" && message.url) {
                const url = normalizeWorkspaceUrl(message.url)
                if (!workspaceNavigationReadyMatches(url, tabsRef.current.find((tab) => tab.id === message.tabId)?.url, pendingNavigationRef.current.get(message.tabId), navigationErrorRef.current.get(message.tabId))) return
                if (pendingNavigationRef.current.get(message.tabId) === url) pendingNavigationRef.current.delete(message.tabId)
                completeTabNavigation(message.tabId, url)
                if (message.tabId === activeTabIdRef.current) {
                    setRouteLoadingTabId(null)
                    if (document.visibilityState === "visible") nativeNavigationPerformance.ready(message.tabId, url)
                }
                return
            }
            if (message.type === "navigation-failed" && message.url) {
                const url = normalizeWorkspaceUrl(message.url)
                if (!workspaceNavigationReadyMatches(url, tabsRef.current.find((tab) => tab.id === message.tabId)?.url, pendingNavigationRef.current.get(message.tabId))) return
                nativeNavigationPerformance.finishTarget(message.tabId, url, "failed")
                const retained = !native && message.failureReason === "drafts" && message.retainedUrl ? normalizeWorkspaceUrl(message.retainedUrl) : null
                const fallback = navigationFallbackRef.current.get(message.tabId)
                completeTabNavigation(message.tabId, url)
                pendingNavigationRef.current.delete(message.tabId)
                if (retained) {
                    // A rejected save is not a broken destination. Reveal the
                    // retained editor so the user can resolve its failed save.
                    setTabs((current) => {
                        const next = current.map((tab) => tab.id !== message.tabId ? tab : fallback?.url === retained ? fallback : { ...tab, url: retained, title: titleForUrl(retained), ...appendWorkspaceTabHistory(tab.history, tab.historyIndex, retained) })
                        tabsRef.current = next
                        saveTabsState(next, activeTabIdRef.current)
                        return next
                    })
                    if (message.tabId === activeTabIdRef.current) setRouteLoadingTabId(null)
                    setBackgroundMutationState("error")
                    setBackgroundMutationError("Your changes are not safely saved yet. Retry saving before leaving this panel.")
                    return
                }
                navigationErrorRef.current.set(message.tabId, url)
                if (message.tabId === activeTabIdRef.current) setRouteLoadingTabId(null)
                setNavigationStateByTab((current) => ({ ...current, [message.tabId]: { status: "error", requestedUrl: url, error: "This page could not load. Please retry." } }))
                return
            }
            if (native && message.type === "history-step") {
                void traverseHistory(message.historyDelta === -1 ? -1 : 1)
                return
            }
            if (message.type === "record-title" && message.url && typeof message.title === "string") {
                const parent = typeof message.parentTitle === "string" ? message.parentTitle.slice(0, 160) : ""
                const recordTitle: WorkspaceTabRecordTitle = { url: normalizeWorkspaceUrl(message.url), title: message.title.slice(0, 200), ...(parent ? { parent } : {}) }
                setTabs((existingTabs) => {
                    const updatedTabs = existingTabs.map((tab) => tab.id === message.tabId ? { ...tab, recordTitle } : tab)
                    tabsRef.current = updatedTabs
                    saveTabsState(updatedTabs, activeTabIdRef.current)
                    return updatedTabs
                })
                return
            }

            if (message.type === "location-replace" && message.url) {
                const url = normalizeWorkspaceUrl(message.url)
                if (message.replacedUrl !== undefined) {
                    const expectedUrl = pendingNavigationRef.current.get(message.tabId)
                        ?? navigationErrorRef.current.get(message.tabId)
                        ?? tabsRef.current.find((tab) => tab.id === message.tabId)?.url
                    try {
                        if (!frame?.contentWindow || !workspaceTabRedirectMatches({
                            actualUrl: frame.contentWindow.location.href, destination: message.url, source: message.replacedUrl,
                            expectedUrl, tabId: message.tabId, workspaceSlug: workspace.slug, origin: window.location.origin,
                        })) return
                    } catch { return }
                }
                markTabFrameReady(message.tabId)
                reportInitialPanelReady(message.tabId)
                readyTabIdsRef.current.add(message.tabId)
                // The frame only reports its location after its bridge effects
                // have mounted. Reply here as the reliable activation
                // handshake instead of relying solely on the iframe load
                // event, which can fire before the frame installs its message
                // listener.
                postToTab(message.tabId, { type: "activate", active: message.tabId === activeTabIdRef.current, refresh: false, url })
                pendingNavigationRef.current.delete(message.tabId)
                // Unlike a probe, this reports a committed in-frame URL
                // replacement (for example an auto-selected conversation).
                // Its old requested URL must not keep a timeout alive.
                navigationErrorRef.current.delete(message.tabId)
                completeTabNavigation(message.tabId)
                if (message.tabId === activeTabIdRef.current) setRouteLoadingTabId(null)
                setTabs((existingTabs) => {
                    const updatedTabs = existingTabs.map((tab) => {
                        if (tab.id !== message.tabId) return tab
                        const history = [...tab.history]
                        history[tab.historyIndex] = url
                        return { ...tab, url, title: titleForUrl(url), history }
                    })
                    tabsRef.current = updatedTabs
                    saveTabsState(updatedTabs, activeTabIdRef.current)
                    return updatedTabs
                })
                return
            }

            if (message.type === "location" && message.url) {
                const url = normalizeWorkspaceUrl(message.url)
                const pendingUrl = pendingNavigationRef.current.get(message.tabId)
                // A native commit from an older render is not the legacy
                // iframe boot handshake and must never replay or change URLs.
                if (native && !workspaceNavigationReadyMatches(url, tabsRef.current.find((tab) => tab.id === message.tabId)?.url, pendingUrl, navigationErrorRef.current.get(message.tabId))) return
                // A probe can report the old committed route while a transition
                // is still streaming. Replaying it restarts valid navigation.
                if (!native && pendingUrl && pendingUrl !== url) return
                if (!native && navigationErrorRef.current.has(message.tabId) && !workspaceNavigationReadyMatches(url, tabsRef.current.find((tab) => tab.id === message.tabId)?.url, undefined, navigationErrorRef.current.get(message.tabId))) return
                markTabFrameReady(message.tabId)
                readyTabIdsRef.current.add(message.tabId)
                postToTab(message.tabId, { type: "activate", active: message.tabId === activeTabIdRef.current, refresh: false })
                if (pendingUrl === url) pendingNavigationRef.current.delete(message.tabId)
                reportInitialPanelReady(message.tabId)
                completeTabNavigation(message.tabId, url)
                if (message.tabId === activeTabIdRef.current) setRouteLoadingTabId(null)
                setTabs((existingTabs) => {
                    const updatedTabs = existingTabs.map((tab) => {
                        if (tab.id !== message.tabId) return tab
                        if (tab.history[tab.historyIndex] === url) return { ...tab, url, title: titleForUrl(url) }
                        if (tab.history[tab.historyIndex - 1] === url) return { ...tab, url, title: titleForUrl(url), historyIndex: tab.historyIndex - 1 }
                        if (tab.history[tab.historyIndex + 1] === url) return { ...tab, url, title: titleForUrl(url), historyIndex: tab.historyIndex + 1 }
                        const nextHistory = appendWorkspaceTabHistory(tab.history, tab.historyIndex, url)
                        return { ...tab, url, title: titleForUrl(url), ...nextHistory }
                    })
                    saveTabsState(updatedTabs, activeTabIdRef.current)
                    return updatedTabs
                })
                if (!routeCanShowRelationshipContext(url)) {
                    setTabContextStatus(message.tabId, { supported: false, relationshipId: null, context: null })
                }
            }

            if (message.type === "mutation") {
                const revision = mutationRevisionRef.current + 1
                mutationRevisionRef.current = revision
                setTabs((existingTabs) => {
                    const updatedTabs = existingTabs.map((tab) => tab.id === message.tabId ? { ...tab, seenRevision: revision } : tab)
                    saveTabsState(updatedTabs, activeTabIdRef.current)
                    return updatedTabs
                })
            }

            if (message.type === "action-start") {
                if (message.tabId === activeTabIdRef.current) setRouteLoadingTabId(message.tabId)
            }

            if (message.type === "action-end") {
                if (message.tabId === activeTabIdRef.current) setRouteLoadingTabId(null)
            }

            if (message.type === "refresh-start") {
                setRefreshingTabIds((current) => {
                    if (current.has(message.tabId)) return current
                    const next = new Set(current)
                    next.add(message.tabId)
                    return next
                })
            }

            if (message.type === "refresh-end") {
                setRefreshingTabIds((current) => {
                    if (!current.has(message.tabId)) return current
                    const next = new Set(current)
                    next.delete(message.tabId)
                    return next
                })
            }

            if (message.type === "mutation-start") {
                const id = message.mutationId || `mutation-${Date.now()}`
                const active = mutationIdsByTabRef.current.get(message.tabId) ?? new Set<string>()
                active.add(id)
                mutationIdsByTabRef.current.set(message.tabId, active)
                setBackgroundMutationCounts((current) => ({ ...current, [message.tabId]: active.size }))
                if (message.tabId === activeTabIdRef.current) {
                    setBackgroundMutationState("saving")
                    setBackgroundMutationError(null)
                }
            }

            if (message.type === "mutation-end") {
                const active = mutationIdsByTabRef.current.get(message.tabId) ?? new Set<string>()
                if (message.mutationId) active.delete(message.mutationId)
                else active.clear()
                mutationIdsByTabRef.current.set(message.tabId, active)
                setBackgroundMutationCounts((current) => ({ ...current, [message.tabId]: active.size }))
                if (message.tabId === activeTabIdRef.current) {
                    setBackgroundMutationState(message.mutationFailed ? "error" : active.size ? "saving" : "saved")
                    setBackgroundMutationError(message.mutationFailed ? message.mutationError || "A workspace change could not be saved." : null)
                }
            }

            if (message.type === "communications-unread" && Number.isFinite(message.unreadCount)) {
                refreshCommunicationsUnread()
            }

            if (message.type === "navigation-start") {
                if (!native && message.url && ((nativePanelsEnabled && nativeWorkspaceRoute(message.url, workspace.slug)) || usesNativeCommunications(message.url))) {
                    const url = normalizeWorkspaceUrl(message.url)
                    void prepareNativeLeave({ destination: { tabId: message.tabId, url } }).then((confirmDeparture) => {
                        if (!confirmDeparture) return
                        confirmDeparture(() => {
                            beginTabNavigation(message.tabId, url)
                            pendingNavigationRef.current.set(message.tabId, url)
                            updateTabForShellNavigation(message.tabId, url)
                            scheduleSoftNavigationFallback(message.tabId, url)
                            readyTabIdsRef.current.delete(message.tabId)
                        })
                    })
                    return
                }
                if (message.url) {
                    const url = normalizeWorkspaceUrl(message.url)
                    beginTabNavigation(message.tabId, url)
                    pendingNavigationRef.current.set(message.tabId, url)
                    updateTabForShellNavigation(message.tabId, url)
                    scheduleSoftNavigationFallback(message.tabId, url)
                }
                readyTabIdsRef.current.delete(message.tabId)
            }

            if (message.type === "open-tab" && message.url) {
                openWorkspaceTab(message.url, message.detailPreview, message.tabId)
            }

            // Chat pressed on a client's framed page (Onboarding): the same action as Chat on their Overview.
            if (message.type === "client-chat" && message.relationshipId && message.title && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(message.relationshipId)) {
                clientChatRef.current({ id: message.relationshipId, title: message.title.slice(0, 120) })
            }

            // Chat pressed on a lead (Campaigns): their conversation in Comms → Leads.
            if (message.type === "lead-chat" && message.conversationId && message.title && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(message.conversationId)) {
                leadChatRef.current({ conversationId: message.conversationId, title: message.title.slice(0, 120) })
            }

            if (message.type === "reopen-closed-tab") {
                reopenClosedTab()
            }

            if (message.type === "context-status") {
                const currentUrl = tabsRef.current.find((tab) => tab.id === message.tabId)?.url
                if (!relationshipContextMatchesRoute(message.url, currentUrl)) return
                const relationshipId = message.relationshipId ?? null
                const supported = message.contextSupported === true && Boolean(relationshipId)

                if (!supported) {
                    const currentStatus = contextStatusByTabRef.current[message.tabId]
                    if (currentStatus?.supported && relationshipId && currentStatus.relationshipId !== relationshipId) return
                    setTabContextStatus(message.tabId, { supported: false, relationshipId: null, context: null })
                    return
                }

                setTabContextStatus(message.tabId, { url: message.url, supported: true, relationshipId, context: message.context ?? null })
            }

            if (message.type === "context-obstruction") {
                const obstructed = message.contextObstructed === true
                contextObstructedByTabRef.current = { ...contextObstructedByTabRef.current, [message.tabId]: obstructed }
                setContextObstructedByTab((current) => current[message.tabId] === obstructed ? current : { ...current, [message.tabId]: obstructed })
            }
        }

        nativeMessageRef.current = (message) => receiveFrameMessage({ origin: window.location.origin, data: message } as MessageEvent<WorkspaceTabFrameMessage>, true)
        const receive = (event: MessageEvent<WorkspaceTabFrameMessage>) => receiveFrameMessage(event)
        window.addEventListener("message", receive)
        return () => { nativeMessageRef.current = () => {}; window.removeEventListener("message", receive) }
    }, [refreshCommunicationsUnread, openCreate, traverseHistory, beginTabNavigation, completeTabNavigation, markTabFrameReady, normalizeWorkspaceUrl, openWorkspaceTab, postToTab, reopenClosedTab, reportInitialPanelReady, requestTabFrameNavigation, routeCanShowRelationshipContext, saveTabsState, scheduleSoftNavigationFallback, setTabContextOpen, setTabContextStatus, showCreationNotice, titleForUrl, updateTabForShellNavigation, workspace.slug, nativeNavigationPerformance, startNativeNavigation, nativePanelsEnabled, prepareNativeLeave, usesNativeCommunications])

    useEffect(() => {
        if (!tabsHydrated || loadedTabIdsRef.current.has(activeTabId)) return
        const tab = tabsRef.current.find((candidate) => candidate.id === activeTabId)
        if (!tab || navigationErrorRef.current.has(tab.id)) return
        if (!pendingNavigationRef.current.has(tab.id)) {
            pendingNavigationRef.current.set(tab.id, tab.url)
            beginTabNavigation(tab.id, tab.url)
        }
        // Initial, new and evicted/restored tabs all need recovery. These
        // bounded probes do not fetch data or restart a document.
        const probe = () => {
            if (!loadedTabIdsRef.current.has(tab.id)) postToTab(tab.id, { type: "probe" })
        }
        const timeouts = [0, 250, 1_000, 3_000, 8_000].map((delay) => window.setTimeout(probe, delay))
        window.addEventListener("focus", probe)
        document.addEventListener("visibilitychange", probe)
        return () => {
            timeouts.forEach((timeout) => window.clearTimeout(timeout))
            window.removeEventListener("focus", probe)
            document.removeEventListener("visibilitychange", probe)
        }
    }, [activeTabId, loadedTabIds, postToTab, tabsHydrated, beginTabNavigation])

    useEffect(() => {
        function start(event: Event) {
            const detail = (event as CustomEvent<WorkspaceMutationEventDetail>).detail
            const tabId = activeTabIdRef.current
            if (!tabId || !detail?.mutationId) return
            const active = mutationIdsByTabRef.current.get(tabId) ?? new Set<string>()
            active.add(detail.mutationId)
            mutationIdsByTabRef.current.set(tabId, active)
            setBackgroundMutationCounts((current) => ({ ...current, [tabId]: active.size }))
            setBackgroundMutationState("saving")
            setBackgroundMutationError(null)
        }
        function end(event: Event) {
            const detail = (event as CustomEvent<WorkspaceMutationEventDetail>).detail
            const tabId = [...mutationIdsByTabRef.current].find(([, ids]) => ids.has(detail?.mutationId))?.[0] ?? activeTabIdRef.current
            if (!tabId || !detail?.mutationId) return
            if (!detail.failed) { nativeCache.invalidate(); mutationRevisionRef.current += 1 }
            const active = mutationIdsByTabRef.current.get(tabId) ?? new Set<string>()
            active.delete(detail.mutationId)
            mutationIdsByTabRef.current.set(tabId, active)
            setBackgroundMutationCounts((current) => ({ ...current, [tabId]: active.size }))
            setBackgroundMutationState(detail.failed ? "error" : active.size ? "saving" : "saved")
            setBackgroundMutationError(detail.failed ? detail.error || "A workspace change could not be saved." : null)
        }
        window.addEventListener(WORKSPACE_MUTATION_START, start)
        window.addEventListener(WORKSPACE_MUTATION_END, end)
        return () => {
            window.removeEventListener(WORKSPACE_MUTATION_START, start)
            window.removeEventListener(WORKSPACE_MUTATION_END, end)
        }
    }, [nativeCache])

    useEffect(() => {
        if (backgroundMutationState !== "saved") return
        const timeout = window.setTimeout(() => setBackgroundMutationState("idle"), 2200)
        return () => window.clearTimeout(timeout)
    }, [backgroundMutationState])

    useEffect(() => {
        if (!tabsHydrated) return
        const shellRoot = shellRootRef.current
        const host = shellRoot?.parentElement
        if (!shellRoot || !host) return
        const hiddenSiblings = Array.from(host.children).filter((element): element is HTMLElement => element instanceof HTMLElement && element !== shellRoot)
        const previousOverflow = document.body.style.overflow
        const root = document.documentElement
        const readViewportBottom = () => readChatViewportBottom(window)
        const panel = shellRoot.querySelector<HTMLElement>("[data-workspace-tab-panels]")
        const topbar = shellRoot.querySelector<HTMLElement>("[data-workspace-topbar]")
        const tabbar = shellRoot.querySelector<HTMLElement>("[data-workspace-tabbar]")
        const mobile = window.matchMedia("(max-width: 1023px)")
        const mobileViewport = panel && topbar && tabbar ? observeMobileWorkspaceViewport({
            view: window, root: shellRoot, panel, topbar, tabbar,
            active: () => mobile.matches && !!panel.querySelector('[data-mobile-comms-tab][data-active="true"]'),
        }) : null
        let mobileOwnsViewport = false
        let conversationOwnsViewport = false
        const visualOrigin = createWorkspaceVisualOrigin({
            readTop: () => topbar?.getBoundingClientRect().top ?? NaN,
            readLimit: () => mobile.matches && document.visibilityState === "visible" && Math.abs((window.visualViewport?.scale ?? 1) - 1) < 0.01
                ? readChatLayoutBottom(window) / 2 : 0,
            writeOffset: (offset) => root.style.setProperty("--workspace-visual-origin-offset", `${offset}px`),
            requestFrame: (callback) => window.requestAnimationFrame(callback),
            cancelFrame: (frame) => window.cancelAnimationFrame(frame),
        })
        let appliedViewportBottom = readChatLayoutBottom(window)
        const applyViewportBottom = (viewportBottom: number) => {
            appliedViewportBottom = viewportBottom
            root.style.setProperty("--workspace-visual-viewport-bottom", `${viewportBottom}px`)
        }
        const viewport = createComposerViewportController({
            readBottom: readViewportBottom,
            readLayoutBottom: () => readChatLayoutBottom(window),
            readAppliedBottom: () => appliedViewportBottom,
            diagnose: (sample) => recordChatViewportDiagnostic(window, "workspace", panel, sample),
            animateKeyboard: () => mobile.matches,
            schedule: (callback, delay) => window.setTimeout(callback, delay),
            cancel: (timer) => window.clearTimeout(timer),
            writeBottom: (viewportBottom, animate) => {
                if (mobileOwnsViewport) return
                // Also covers bounded late-metric reconciliation, which runs
                // without a new browser viewport event.
                visualOrigin.update()
                if (!panel) { applyViewportBottom(viewportBottom); return }
                requestChatViewportMotion(panel, appliedViewportBottom, viewportBottom,
                    animate ? COMPOSER_KEYBOARD_MOTION_MS : 0, applyViewportBottom)
            },
        })
        const origin = createViewportOriginRecovery({
            canRestore: () => {
                const visualViewport = window.visualViewport
                return document.visibilityState === "visible" && (!visualViewport || (
                    Math.abs(visualViewport.scale - 1) < 0.01 &&
                    Math.abs(visualViewport.offsetTop) < 1 &&
                    visualViewport.height >= root.clientHeight - 1
                ))
            },
            restore: () => {
                if (root.scrollTop !== 0) root.scrollTop = 0
                if (document.body.scrollTop !== 0) document.body.scrollTop = 0
            },
            requestFrame: (callback) => window.requestAnimationFrame(callback),
            cancelFrame: (frame) => window.cancelAnimationFrame(frame),
        })
        let composerFocused = false
        const activeComposer = () => {
            const frame = iframeRefs.current.get(activeTabIdRef.current)
            if (frame && document.activeElement === frame && frame.getBoundingClientRect().height > 0) {
                try { return frame.contentDocument ? focusedChatComposer(frame.contentDocument) : null } catch { return null }
            }
            return focusedChatComposer(document)
        }
        const syncComposerFocus = () => {
            const focused = !!activeComposer()
            if (focused === composerFocused) return
            composerFocused = focused
            if (focused) { origin.focus(); viewport.focus() }
            else { origin.blur(); viewport.blur() }
        }
        const applyMobileViewport = () => {
            if (mobileConversationIsOpen(window)) {
                conversationOwnsViewport = true
                mobileViewport?.suspend()
                origin.suspend()
                visualOrigin.suspend()
                viewport.suspend()
                return true
            }
            const releasedConversation = conversationOwnsViewport
            if (conversationOwnsViewport) {
                conversationOwnsViewport = false
                mobileViewport?.resume()
            }
            if (mobileViewport?.update()) {
                if (!mobileOwnsViewport) {
                    mobileOwnsViewport = true
                    origin.suspend()
                    visualOrigin.suspend()
                    viewport.suspend()
                }
                return true
            }
            if (mobileOwnsViewport || releasedConversation) {
                mobileOwnsViewport = false
                composerFocused = false
                visualOrigin.resume()
                origin.resume()
                viewport.resume()
            }
            return false
        }
        // Correct the origin before capturing a visible composer position;
        // afterward would add native pan to an already-calculated translation.
        const holdWorkspaceViewport = () => {
            if (document.visibilityState === "hidden") return
            if (applyMobileViewport()) return
            visualOrigin.update()
            syncComposerFocus()
            origin.update()
            viewport.update()
        }
        const handleComposerFocus = (event: Event) => {
            const { focused, sourceWindow } = (event as CustomEvent<WorkspaceComposerFocusEventDetail>).detail ?? {}
            if (typeof focused !== "boolean" || document.visibilityState === "hidden") return
            if (sourceWindow !== window && sourceWindow !== iframeRefs.current.get(activeTabIdRef.current)?.contentWindow) return
            if (applyMobileViewport()) return
            visualOrigin.update()
            composerFocused = focused
            if (focused) { origin.focus(); viewport.focus() }
            else { origin.blur(); viewport.blur() }
        }
        const suspendWorkspaceViewport = () => {
            mobileViewport?.suspend()
            origin.suspend()
            visualOrigin.suspend()
            activeComposer()?.blur()
            const activeElement = document.activeElement
            if (activeElement instanceof HTMLElement) activeElement.blur()
            composerFocused = false
            viewport.suspend()
        }
        const resumeWorkspaceViewport = () => {
            if (document.visibilityState !== "visible") return
            if (mobileConversationIsOpen(window)) { applyMobileViewport(); return }
            mobileViewport?.resume()
            if (applyMobileViewport()) return
            visualOrigin.resume()
            origin.resume()
            viewport.resume()
            syncComposerFocus()
        }
        const handleWorkspaceVisibility = () => {
            if (document.visibilityState === "hidden") suspendWorkspaceViewport()
            else resumeWorkspaceViewport()
        }
        const previousStates = hiddenSiblings.map((element) => ({ element, hidden: element.hidden, inert: element.inert, ariaHidden: element.getAttribute("aria-hidden") }))
        document.body.style.overflow = "hidden"
        document.body.dataset.workspaceTabsHosted = "true"
        root.dataset.workspaceViewportLocked = "true"
        syncComposerViewportRef.current = holdWorkspaceViewport
        window.addEventListener("resize", holdWorkspaceViewport)
        mobile.addEventListener("change", holdWorkspaceViewport)
        window.visualViewport?.addEventListener("resize", holdWorkspaceViewport)
        window.visualViewport?.addEventListener("scroll", holdWorkspaceViewport)
        window.addEventListener(WORKSPACE_COMPOSER_FOCUS_EVENT, handleComposerFocus)
        window.addEventListener(MOBILE_CONVERSATION_VISIBILITY_EVENT, holdWorkspaceViewport)
        document.addEventListener("visibilitychange", handleWorkspaceVisibility)
        window.addEventListener("pagehide", suspendWorkspaceViewport)
        window.addEventListener("pageshow", resumeWorkspaceViewport)
        holdWorkspaceViewport()
        window.dispatchEvent(new Event(WORKSPACE_TAB_VISIBILITY_EVENT))
        hiddenSiblings.forEach((element) => {
            element.hidden = true
            element.inert = true
            element.setAttribute("aria-hidden", "true")
        })

        return () => {
            window.removeEventListener("resize", holdWorkspaceViewport)
            mobile.removeEventListener("change", holdWorkspaceViewport)
            window.visualViewport?.removeEventListener("resize", holdWorkspaceViewport)
            window.visualViewport?.removeEventListener("scroll", holdWorkspaceViewport)
            window.removeEventListener(WORKSPACE_COMPOSER_FOCUS_EVENT, handleComposerFocus)
            window.removeEventListener(MOBILE_CONVERSATION_VISIBILITY_EVENT, holdWorkspaceViewport)
            document.removeEventListener("visibilitychange", handleWorkspaceVisibility)
            window.removeEventListener("pagehide", suspendWorkspaceViewport)
            window.removeEventListener("pageshow", resumeWorkspaceViewport)
            origin.dispose()
            viewport.dispose()
            visualOrigin.dispose()
            mobileViewport?.dispose()
            syncComposerViewportRef.current = null
            document.body.style.overflow = previousOverflow
            delete document.body.dataset.workspaceTabsHosted
            delete root.dataset.workspaceViewportLocked
            root.style.removeProperty("--workspace-visual-viewport-bottom")
            root.style.removeProperty("--workspace-visual-origin-offset")
            window.dispatchEvent(new Event(WORKSPACE_TAB_VISIBILITY_EVENT))
            previousStates.forEach(({ element, hidden, inert, ariaHidden }) => {
                element.hidden = hidden
                element.inert = inert
                if (ariaHidden === null) element.removeAttribute("aria-hidden")
                else element.setAttribute("aria-hidden", ariaHidden)
            })
        }
    }, [tabsHydrated])

    useEffect(() => {
        syncComposerViewportRef.current?.()
    }, [activeTabId])

    useEffect(() => {
        const close = (event: MouseEvent) => {
            const target = event.target as Node
            const inDesktopSearch = desktopSearchRef.current?.contains(target)
            const inMobileSearch = mobileSearchRef.current?.contains(target)
            if (!inDesktopSearch && !inMobileSearch) setSearchOpen(false)
        }
        const escape = (event: KeyboardEvent) => {
            if (event.key !== "Escape" || event.isComposing || !searchOpen) return
            // Focus can synchronously invoke the input's opening handler.
            // Closing last keeps Escape closed even from the Retry button.
            if (window.matchMedia("(min-width: 768px)").matches) desktopSearchInputRef.current?.focus()
            else mobileSearchTriggerRef.current?.focus()
            setSearchOpen(false)
        }
        const closeForOtherDropdown = (event: Event) => {
            setMobileContextKey(null)
            setPhoneMoreOpen(false)
            if ((event as CustomEvent<string>).detail !== searchMenuId) setSearchOpen(false)
        }
        document.addEventListener("mousedown", close)
        document.addEventListener("keydown", escape)
        window.addEventListener("betelgeze:dropdown-open", closeForOtherDropdown)
        return () => {
            document.removeEventListener("mousedown", close)
            document.removeEventListener("keydown", escape)
            window.removeEventListener("betelgeze:dropdown-open", closeForOtherDropdown)
        }
    }, [searchMenuId, searchOpen])

    useEffect(() => {
        const isMac = /Mac|iPhone|iPad|iPod/i.test(window.navigator.platform) || /Mac OS|iPhone|iPad|iPod/i.test(window.navigator.userAgent)
        deferNavigationStateUpdate(() => setSearchShortcutLabel(isMac ? "⌘J" : "Ctrl+J"))
        const openFromShortcut = (event: KeyboardEvent) => {
            if (event.key.toLowerCase() !== "j") return
            if (isMac ? !event.metaKey : !event.ctrlKey) return
            event.preventDefault()
            window.dispatchEvent(new CustomEvent("betelgeze:dropdown-open", { detail: searchMenuId }))
            setSearchOpen(true)
            window.requestAnimationFrame(() => {
                if (window.matchMedia("(min-width: 768px)").matches) desktopSearchInputRef.current?.focus()
                else mobileSearchInputRef.current?.focus()
            })
        }
        document.addEventListener("keydown", openFromShortcut)
        return () => document.removeEventListener("keydown", openFromShortcut)
    }, [searchMenuId])

    useEffect(() => {
        function handleReopenClosedTab(event: KeyboardEvent) {
            if (!isReopenClosedTabShortcut(event)) return
            if (canAddTabRef.current && closedTabsRef.current.length) { event.preventDefault(); void reopenClosedTab() }
        }

        document.addEventListener("keydown", handleReopenClosedTab)
        return () => document.removeEventListener("keydown", handleReopenClosedTab)
    }, [reopenClosedTab])

    useEffect(() => {
        deferNavigationStateUpdate(() => {
            if (layout === "today") {
                // The person's own choice if they made one. Otherwise names at desktop width and the folded rail on a
                // tablet, where the page needs the room. A phone's drawer always starts closed.
                const stored = shellStorage.get(todaySidebarStorageKey)
                const phone = window.matchMedia("(max-width: 767px)").matches
                setSidebarOpen(!phone && (stored === null ? window.matchMedia("(min-width: 1024px)").matches : stored === "true"))
            } else setSidebarOpen(shellStorage.get(sidebarStorageKey) === "true")
            setSidebarHydrated(true)
        })
    }, [shellStorage, layout])

    useEffect(() => {
        return () => {
            if (sidebarTransitionTimeout.current) window.clearTimeout(sidebarTransitionTimeout.current)
            if (tabWarmTimeoutRef.current) window.clearTimeout(tabWarmTimeoutRef.current)
            dragCleanupRef.current?.()
        }
    }, [])

    const todayWide = useTodayWide(layout === "today")

    useEffect(() => {
        // The Today layout restyles only the shell frame (globals.css); the resident tab model below is unchanged.
        document.body.dataset.workspaceLayout = layout
        return () => { delete document.body.dataset.workspaceLayout }
    }, [layout])

    useEffect(() => {
        document.body.dataset.workspaceSidebarOpen = sidebarOpen ? "true" : "false"
        document.body.dataset.workspaceSidebarTransition = sidebarTransitionEnabled ? "true" : "false"
        // Today layout: a flush column, 15rem with names or 3.25rem folded. Tabbed layout: the floating box and its gutters.
        // Until the stored choice is read, the Today layout's width comes from the style tag the shell renders (below).
        if (layout !== "today" || sidebarHydrated) document.documentElement.style.setProperty("--workspace-sidebar-width", layout === "today" ? sidebarOpen ? "15rem" : "3.25rem" : sidebarOpen ? "18rem" : "5rem")
        // The Today layout remembers only what the person chose with the toggle (toggleSidebar), not a width's default.
        if (sidebarHydrated && layout !== "today") shellStorage.set(sidebarStorageKey, sidebarOpen ? "true" : "false")

        return () => {
            document.body.dataset.workspaceSidebarOpen = "false"
            document.body.dataset.workspaceSidebarTransition = "false"
            document.documentElement.style.setProperty("--workspace-sidebar-width", "0px")
        }
    }, [sidebarOpen, sidebarHydrated, sidebarTransitionEnabled, shellStorage, layout])

    useEffect(() => {
        if (searchOpen) mobileSearchInputRef.current?.focus()
    }, [searchOpen])

    useEffect(() => {
        // Auth notifications are local to the existing browser client. This
        // listener does not change presence, subscriptions or unread behavior.
        const client = createSupabaseBrowserClient()
        const { data } = client.auth.onAuthStateChange((_event, session) => {
            if (session?.user.id === currentUserId) return
            invalidateSearch()
            setSearchOpen(false)
            setQuery("")
        })
        return () => data.subscription.unsubscribe()
    }, [currentUserId, invalidateSearch])

    useEffect(() => {
        if (!tabsHydrated || !activeTabId) return
        const tab = tabs.find((candidate) => candidate.id === activeTabId)
        if (!tab) return
        const url = new URL(tab.url, window.location.origin)
        const intent = url.searchParams.get("create")
        if (intent !== "relationship" && intent !== "work-item" && intent !== "asset" && intent !== "note" && intent !== "okr") return
        if ((intent === "relationship" && !canAccessWorkspacePanel(workspacePanelByKey("relationships"), workspaceRole, workspaceCapabilities))
            || ((intent === "work-item" || intent === "asset" || intent === "note") && !canAccessPrivateWorkspacePanels(workspaceRole))
            || (intent === "okr" && !canAccessPrivateWorkspacePanels(workspaceRole))) return
        const key = `${tab.id}:${url.pathname}:${intent}`
        if (createIntentHandledRef.current === key) return
        createIntentHandledRef.current = key
        setCreateTarget(intent)
    }, [activeTabId, tabs, tabsHydrated, workspaceCapabilities, workspaceRole])

    useEffect(() => {
        if (!tabsHydrated) return
        const updateCanAddTab = () => {
            const strip = tabStripRef.current
            if (!strip) return
            if (window.matchMedia("(max-width: 767px)").matches) {
                const nextCanAddTab = tabs.length < 8
                canAddTabRef.current = nextCanAddTab
                setCanAddTab(nextCanAddTab)
                return
            }
            const gap = Number.parseFloat(window.getComputedStyle(strip).columnGap || "0") || 0
            const children = Array.from(strip.children).filter((child): child is HTMLElement => child instanceof HTMLElement)
            const currentContentWidth = children.reduce((sum, child) => sum + child.offsetWidth, 0) + Math.max(0, children.length - 1) * gap
            const minimumNewTabSpace = 128 + gap
            const nextCanAddTab = currentContentWidth + minimumNewTabSpace <= strip.clientWidth
            canAddTabRef.current = nextCanAddTab
            setCanAddTab(nextCanAddTab)
        }

        updateCanAddTab()
        window.addEventListener("resize", updateCanAddTab)
        const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateCanAddTab) : null
        if (tabStripRef.current) observer?.observe(tabStripRef.current)
        return () => {
            window.removeEventListener("resize", updateCanAddTab)
            observer?.disconnect()
        }
    }, [tabs, tabsHydrated])

    useEffect(() => {
        if (!routeLoadingTabId) return

        const timeout = window.setTimeout(() => {
            setRouteLoadingTabId(null)
        }, 8000)

        return () => window.clearTimeout(timeout)
    }, [routeLoadingTabId])

    useEffect(() => {
        if (!tabsHydrated) return
        deferNavigationStateUpdate(() => {
            setContextOpenByTab((current) => {
                let changed = false
                const next: Record<string, boolean> = {}
                for (const tab of tabs) {
                    const stored = shellStorage.get(workspaceTabContextStorageKey(workspace.slug, tab.id))
                    next[tab.id] = stored === null ? current[tab.id] ?? true : stored !== "false"
                    if (next[tab.id] !== current[tab.id]) changed = true
                }
                return changed || Object.keys(current).length !== Object.keys(next).length ? next : current
            })
        })
    }, [tabs, tabsHydrated, workspace.slug, shellStorage])


    function goBack() {
        traverseHistory(-1)
    }

    function goForward() {
        traverseHistory(1)
    }

    function reloadWorkspace() {
        const tabId = activeTabIdRef.current
        const tab = tabsRef.current.find((candidate) => candidate.id === tabId)
        if (!tab) return
        postToTab(tabId, { type: "activate", active: true, refresh: true })
    }

    function openDesktopSearch() {
        if (!searchOpen) window.dispatchEvent(new CustomEvent("betelgeze:dropdown-open", { detail: searchMenuId }))
        setSearchOpen(true)
    }

    function openMobileSearch() {
        closeSidebarAfterNavigation()
        if (!searchOpen) window.dispatchEvent(new CustomEvent("betelgeze:dropdown-open", { detail: searchMenuId }))
        setSearchOpen(true)
        window.requestAnimationFrame(() => mobileSearchInputRef.current?.focus())
    }


    function chooseSearchResult(item: WorkspaceSearchResult) {
        const current = search.selected(item.id)
        if (!current) return
        setSearchOpen(false)
        navigateSearchDestination(current.href)
    }

    function submitSearch(event: ReactKeyboardEvent<HTMLInputElement>) {
        if (event.nativeEvent.isComposing || event.keyCode === 229) return false
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) && search.state.status === "results") {
            event.preventDefault()
            search.moveSelection(event.key as "ArrowDown" | "ArrowUp" | "Home" | "End")
            return true
        }
        if (event.key !== "Enter") return false
        event.preventDefault()
        const item = search.selected()
        if (!item) return false
        chooseSearchResult(item)
        return true
    }

    function handleCreated(result: WorkspaceCreateActionState, target: WorkspaceCreateTarget) {
        setCreateTarget(null)
        if (!result.href) return
        if (target === "relationship") setClientRailRevision((value) => value + 1)
        const revision = mutationRevisionRef.current + 1
        mutationRevisionRef.current = revision
        const tabId = activeTabIdRef.current
        setTabs((existingTabs) => {
            const updatedTabs = existingTabs.map((tab) => tab.id === tabId ? { ...tab, seenRevision: revision } : tab)
            saveTabsState(updatedTabs, tabId)
            return updatedTabs
        })
        postToTab(tabId, { type: "activate", active: true, refresh: true })
        showCreationNotice({
            label: result.notice ?? (target === "relationship" ? "Relationship added" : target === "work-item" ? "Work item added" : target === "asset" ? "Asset added" : target === "note" ? "Note added" : "OKR created"),
            href: result.href,
        })
    }

    function toggleSidebar() {
        setMobileContextKey(null)
        if (sidebarTransitionTimeout.current) window.clearTimeout(sidebarTransitionTimeout.current)
        setSidebarTransitionEnabled(true)
        sidebarTransitionTimeout.current = window.setTimeout(() => {
            setSidebarTransitionEnabled(false)
            sidebarTransitionTimeout.current = null
        }, 240)
        // Today layout: folding or unfolding from md up is the person's choice and is remembered; a phone's drawer is not.
        if (layout === "today" && !window.matchMedia("(max-width: 767px)").matches) shellStorage.set(todaySidebarStorageKey, sidebarOpen ? "false" : "true")
        setSidebarOpen((value) => !value)
    }

    function closeSidebarAfterNavigation() {
        // The Today layout has no phone drawer to close, and its fold is the person's choice from md up.
        if (layout !== "today" && window.matchMedia("(max-width: 767px)").matches) setSidebarOpen(false)
    }

    async function navigateActiveTab(href: string) {
        const intent = startNativeNavigation(href, "navigation", activeTabIdRef.current)
        const requestedTabId = activeTabIdRef.current
        const requestedUrl = normalizeWorkspaceUrl(href)
        const confirmDeparture = await prepareNativeLeave({ destination: { tabId: requestedTabId, url: requestedUrl } })
        if (!confirmDeparture) { nativeNavigationPerformance.finish(intent, "failed"); return }
        const committed = confirmDeparture(() => {
            setMobileContextKey(null)
            const tabId = activeTabIdRef.current
            if (!tabId) { nativeNavigationPerformance.finish(intent, "aborted"); return }
            const url = normalizeWorkspaceUrl(href)
            const currentTab = tabsRef.current.find((candidate) => candidate.id === tabId)
            const isLoaded = loadedTabIdsRef.current.has(tabId)
            const alreadyPending = pendingNavigationRef.current.get(tabId) === url
            if (alreadyPending || (currentTab?.url === url && isLoaded && !pendingNavigationRef.current.has(tabId))) { nativeNavigationPerformance.finish(intent, "aborted"); return }
            beginTabNavigation(tabId, url)
            if (currentTab?.url !== url) {
                updateTabForShellNavigation(tabId, url)
                if (!routeCanShowRelationshipContext(url)) {
                    setTabContextStatus(tabId, { supported: false, relationshipId: null, context: null })
                }
            }

            pendingNavigationRef.current.set(tabId, url)
            requestTabFrameNavigation(tabId, url)
        })
        if (!committed) { nativeNavigationPerformance.finish(intent, "failed"); return }
    }

    function isStandaloneBuilderHref(href: string) {
        return isWorkspaceOnboardingBuilderUrl(href, workspace.slug, window.location.origin)
    }

    function navigateWorkspaceDestination(href: string) {
        if (isStandaloneBuilderHref(href)) {
            openOnboardingBuilderWindow(href, workspace.slug)
            navigateActiveTab(href)
            return
        }
        navigateActiveTab(href)
    }

    function navigateSearchDestination(href: string) {
        if (isStandaloneBuilderHref(href)) {
            navigateWorkspaceDestination(href)
            return
        }
        if (workspaceRouteIsRecordDetail(href, workspace.slug, window.location.origin)) {
            openWorkspaceTab(href)
            return
        }
        navigateActiveTab(href)
    }

    function handleFrameLoad(tabId: string) {
        // load may arrive after a redirect or before bridge effects. Probe the
        // document instead of navigating it back to a stale expected URL.
        if (tabId === initialTab.id) markWorkspaceLaunch("initial_frame_loaded_ms")
        postToTab(tabId, { type: "probe" })
        postToTab(tabId, { type: "activate", active: tabId === activeTabIdRef.current, refresh: false })
    }

    const switchTab = useCallback(async (tab: WorkspaceTab) => {
        if (tab.id === activeTabIdRef.current) {
            // Choosing the retained tab cancels an earlier pending departure.
            // Otherwise A -> B (awaiting checkpoint) -> A would still open B.
            ++nativeNavigationSequence.current
            departureAbortRef.current?.abort()
            departureAbortRef.current = null
            warmAbortRef.current?.abort()
            nativeNavigationPerformance.cancel()
            return
        }
        const intent = startNativeNavigation(tab.url, "tab_switch", tab.id)
        const confirmDeparture = await prepareNativeLeave({ activateTabId: tab.id })
        if (!confirmDeparture) { nativeNavigationPerformance.finish(intent, "failed"); return }
        const committed = confirmDeparture(() => {
            const currentTabs = tabsRef.current
            const currentTab = currentTabs.find((candidate) => candidate.id === tab.id)
            if (!currentTab) { nativeNavigationPerformance.finish(intent, "aborted"); return }
            const previousTabId = activeTabIdRef.current
            const refresh = currentTab.seenRevision < mutationRevisionRef.current
            const nextTabs = currentTabs.map((existingTab) => existingTab.id === tab.id && refresh
                ? { ...existingTab, seenRevision: mutationRevisionRef.current }
                : existingTab)
            activeTabIdRef.current = tab.id
            tabsRef.current = nextTabs
            setTabs(nextTabs)
            activateWorkspaceTab(tab.id)
            saveTabsState(nextTabs, tab.id)
            window.requestAnimationFrame(() => {
                postToTab(previousTabId, { type: "activate", active: false, refresh: false })
                postToTab(tab.id, { type: "activate", active: true, refresh })
                // about:blank during initial loading is not a stale document.
                postToTab(tab.id, { type: "probe" })
            })
        })
        if (!committed) { nativeNavigationPerformance.finish(intent, "failed"); return }
    }, [activateWorkspaceTab, postToTab, saveTabsState, prepareNativeLeave, startNativeNavigation, nativeNavigationPerformance])

    useEffect(() => {
        function receiveBuilderReturn(event: MessageEvent<OnboardingBuilderWindowSignal>) {
            const message = event.data
            if (event.origin !== window.location.origin || message?.source !== ONBOARDING_BUILDER_WINDOW_SOURCE || message.workspaceSlug !== workspace.slug || message.type !== "return") return
            const builderTab = tabs.find((tab) => isWorkspaceOnboardingBuilderUrl(tab.url, workspace.slug, window.location.origin))
            if (builderTab) switchTab(builderTab)
            window.focus()
        }

        window.addEventListener("message", receiveBuilderReturn)
        return () => window.removeEventListener("message", receiveBuilderReturn)
    }, [switchTab, tabs, workspace.slug])

    function switchTabFromKeyboard(event: ReactKeyboardEvent<HTMLButtonElement>, tabIndex: number) {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home" && event.key !== "End") return
        event.preventDefault()
        const nextIndex = event.key === "Home"
            ? 0
            : event.key === "End"
                ? visibleTabs.length - 1
                : (tabIndex + (event.key === "ArrowRight" ? 1 : -1) + visibleTabs.length) % visibleTabs.length
        const nextTab = visibleTabs[nextIndex]
        tabButtonRefs.current.get(nextTab.id)?.focus()
        switchTab(nextTab)
    }

    function beginTabDrag(event: ReactPointerEvent<HTMLButtonElement>, tabId: string) {
        if (tabs.length <= 1 || event.button !== 0 || editingTabId) return
        dragCleanupRef.current?.()
        suppressTabClickRef.current = ""
        const startX = event.clientX
        const previousUserSelect = document.body.style.userSelect
        const previousCursor = document.body.style.cursor
        const draggedTab = tabs.find((tab) => tab.id === tabId)
        const draggedTabRect = event.currentTarget.parentElement?.getBoundingClientRect()
        const stripNode = tabStripRef.current
        if (!draggedTab || !draggedTabRect || !stripNode) return
        const dragStrip = stripNode
        const dragRect = draggedTabRect
        const dragTab = draggedTab
        const grabOffsetX = startX - draggedTabRect.left
        let orderedTabs = tabs
        let started = false
        let edgeFrame = 0
        let lastClientX = startX

        function scrollDragEdge() {
            const rect = dragStrip.getBoundingClientRect()
            const direction = lastClientX < rect.left + 28 ? -1 : lastClientX > rect.right - 28 ? 1 : 0
            const previousScroll = dragStrip.scrollLeft
            if (direction) dragStrip.scrollLeft += direction * 8
            if (dragStrip.scrollLeft !== previousScroll) updateDrag(lastClientX)
            edgeFrame = window.requestAnimationFrame(scrollDragEdge)
        }

        function updateDrag(clientX: number) {
            const stripRect = dragStrip.getBoundingClientRect()
            const previewLeft = Math.min(
                Math.max(clientX - stripRect.left - grabOffsetX, 0),
                Math.max(0, dragStrip.clientWidth - dragRect.width)
            )
            setTabDragPreview((current) => current ? { ...current, left: previewLeft } : current)

            const remainingTabs = orderedTabs.filter((tab) => tab.id !== tabId)
            const rects = remainingTabs
                .map((tab) => tabButtonRefs.current.get(tab.id)?.parentElement?.getBoundingClientRect() ?? null)
                .filter((rect): rect is DOMRect => Boolean(rect))
            if (rects.length !== remainingTabs.length) return

            const foundIndex = rects.findIndex((rect) => clientX < rect.left + rect.width / 2)
            const targetIndex = foundIndex === -1 ? rects.length : foundIndex
            setTabs((currentTabs) => {
                const nextTabs = reorderWorkspaceTabs(currentTabs, tabId, targetIndex)
                orderedTabs = nextTabs
                return nextTabs
            })
        }

        dragCleanupRef.current = beginWorkspaceTabGesture(event.currentTarget, event, {
            onLift(clientX) {
                started = true
                lastClientX = clientX
                edgeFrame = window.requestAnimationFrame(scrollDragEdge)
                dragStartedTabIdRef.current = tabId
                lastTouchTabTapRef.current = { tabId: "", time: 0 }
                document.body.style.userSelect = "none"
                document.body.style.cursor = "grabbing"
                setDraggingTabId(tabId)
                const stripRect = dragStrip.getBoundingClientRect()
                setTabDragPreview({
                    left: Math.min(Math.max(clientX - stripRect.left - grabOffsetX, 0), Math.max(0, dragStrip.clientWidth - dragRect.width)),
                    width: dragRect.width,
                    title: workspaceTabDisplayTitle(dragTab),
                    active: tabId === activeTabIdRef.current,
                })
            },
            onMove(clientX) {
                lastClientX = clientX
                updateDrag(clientX)
            },
            onFinish(result) {
                window.cancelAnimationFrame(edgeFrame)
                dragCleanupRef.current = null
                document.body.style.userSelect = previousUserSelect
                document.body.style.cursor = previousCursor
                dragStartedTabIdRef.current = ""
                setDraggingTabId(null)
                setTabDragPreview(null)
                if (started && result === "cancel") setTabs(tabs)
                if (result === "drop") saveTabsState(orderedTabs, activeTabIdRef.current)
                if (result === "tap") return
                lastTouchTabTapRef.current = { tabId: "", time: 0 }
                suppressTabClickRef.current = tabId
                window.setTimeout(() => {
                    if (suppressTabClickRef.current === tabId) suppressTabClickRef.current = ""
                }, 400)
            },
        })
    }

    function startTabRename(tab: WorkspaceTab) {
        if (dragStartedTabIdRef.current) return
        setEditingTabId(tab.id)
        setEditingTabTitle(workspaceTabDisplayTitle(tab))
    }

    function saveTabRename(tabId: string) {
        const customTitle = normalizeWorkspaceTabCustomTitle(editingTabTitle)
        setTabs((currentTabs) => {
            const updatedTabs = currentTabs.map((tab) => tab.id === tabId
                ? { ...tab, customTitle: customTitle ?? undefined }
                : tab)
            saveTabsState(updatedTabs, activeTabIdRef.current)
            return updatedTabs
        })
        setEditingTabId(null)
        setEditingTabTitle("")
    }

    function cancelTabRename() {
        setEditingTabId(null)
        setEditingTabTitle("")
    }

    function handleTabTouchTap(event: ReactPointerEvent<HTMLButtonElement>, tab: WorkspaceTab) {
        if (event.pointerType !== "touch" || dragStartedTabIdRef.current === tab.id || suppressTabClickRef.current === tab.id) return
        const now = event.timeStamp
        const previous = lastTouchTabTapRef.current
        if (previous.tabId === tab.id && now - previous.time <= 350) {
            lastTouchTabTapRef.current = { tabId: "", time: 0 }
            startTabRename(tab)
            return
        }
        lastTouchTabTapRef.current = { tabId: tab.id, time: now }
    }

    async function addTab() {
        if (!canAddTabRef.current || tabsRef.current.length >= 8) return
        const newTabId = createTabId()
        const confirmDeparture = await prepareNativeLeave({ activateTabId: newTabId })
        if (!confirmDeparture) return
        const committed = confirmDeparture(() => {
            const currentTabs = tabsRef.current
            if (!canAddTabRef.current || currentTabs.length >= 8) return
            const currentTab = currentTabs.find((candidate) => candidate.id === activeTabIdRef.current)
            const url = currentTab?.url ?? defaultWorkspaceUrl
            const history = currentTab?.history.length ? [...currentTab.history] : [url]
            const historyIndex = currentTab ? Math.min(Math.max(currentTab.historyIndex, 0), history.length - 1) : 0
            const tab = {
                id: newTabId,
                title: titleForUrl(url),
                url,
                history,
                historyIndex,
                seenRevision: currentTab?.seenRevision ?? mutationRevisionRef.current,
            }
            tabFrameOrderRef.current.push(tab.id)
            setTabFrameOrder([...tabFrameOrderRef.current])
            const nextTabs = insertWorkspaceTabAfter(currentTabs, tab, activeTabIdRef.current)
            tabsRef.current = nextTabs
            activeTabIdRef.current = tab.id
            setTabs(nextTabs)
            activateWorkspaceTab(tab.id)
            const currentContextOpen = currentTab ? contextOpenByTab[currentTab.id] ?? true : true
            shellStorage.set(workspaceTabContextStorageKey(workspace.slug, tab.id), currentContextOpen ? "true" : "false")
            setContextOpenByTab((current) => ({ ...current, [tab.id]: currentContextOpen }))
            saveTabsState(nextTabs, tab.id)
        })
        if (!committed) return
    }

    function toggleContextPanel() {
        const tabId = activeTabIdRef.current
        if (!tabId) return
        const activeContextStatus = contextStatusByTabRef.current[tabId]
        if (!activeContextStatus?.supported) return
        const nextOpen = !(contextOpenByTab[tabId] ?? true)
        setTabContextOpen(tabId, nextOpen)
    }

    async function closeTab(tabId: string) {
        const requestedTabs = tabsRef.current
        if (requestedTabs.length <= 1) return
        const requestedIndex = requestedTabs.findIndex((tab) => tab.id === tabId)
        if (requestedIndex < 0) return
        const requestedRemaining = requestedTabs.filter((tab) => tab.id !== tabId)
        const requestedActive = tabId === activeTabIdRef.current
            ? requestedRemaining[Math.max(0, requestedIndex - 1)] ?? requestedRemaining[0]
            : requestedRemaining.find((tab) => tab.id === activeTabIdRef.current) ?? requestedRemaining[0]
        const confirmDeparture = await prepareNativeLeave({ closeTabId: tabId, activateTabId: requestedActive.id })
        if (!confirmDeparture) return
        const committed = confirmDeparture(() => {
            const currentTabs = tabsRef.current
            const tabIndex = currentTabs.findIndex((tab) => tab.id === tabId)
            const closedTab = currentTabs[tabIndex]
            const nextTabs = currentTabs.filter((tab) => tab.id !== tabId)
            const nextActiveTab = nextTabs.find((tab) => tab.id === requestedActive.id)
            if (!closedTab || !nextActiveTab) return
            closedTabsRef.current.push({ tab: closedTab, index: tabIndex, contextOpen: contextOpenByTab[tabId] ?? true })
            if (closedTabsRef.current.length > 20) closedTabsRef.current.shift()
            discardWorkspaceTabState(tabId)
            activeTabIdRef.current = nextActiveTab.id
            tabsRef.current = nextTabs
            setTabs(nextTabs)
            activateWorkspaceTab(nextActiveTab.id)
            saveTabsState(nextTabs, nextActiveTab.id)
            if (tabId === activeTabId) {
                const refresh = nextActiveTab.seenRevision < mutationRevisionRef.current
                window.requestAnimationFrame(() => postToTab(nextActiveTab.id, { type: "activate", active: true, refresh }))
            }
        })
        if (!committed) return
    }

    const navButtonClass = "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-neutral-400 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:text-neutral-400"
    const sidebarPanels: (typeof WORKSPACE_PANELS[number] | typeof CAMPAIGNS_PANEL)[] = WORKSPACE_PANELS.filter((panel) => canAccessWorkspacePanel(panel, workspaceRole, workspaceCapabilities))
    if (campaignsPilot && canAccessWorkspacePanel(CAMPAIGNS_PANEL, workspaceRole, workspaceCapabilities)) sidebarPanels.splice(Math.max(0, sidebarPanels.findIndex((panel) => panel.key === "relationships") + 1), 0, CAMPAIGNS_PANEL)
    const sidebarItems = sidebarPanels.map((panel) => ({
        ...panel,
        href: workspacePanelHref(workspace.slug, panel),
        activeHrefs: ("activeRoutes" in panel ? panel.activeRoutes : [panel.route]).map((route) => `/${workspace.slug}/${route}`),
        icon: workspacePanelIcon(panel.key),
        standalone: "standalone" in panel && panel.standalone === true,
    }))
    const canCreateOkr = canAccessPrivateWorkspacePanels(workspaceRole)
    const canCreateRelationship = canAccessWorkspacePanel(workspacePanelByKey("relationships"), workspaceRole, workspaceCapabilities)
    const canCreateLibraryItem = canAccessPrivateWorkspacePanels(workspaceRole)
    const visibleTabs: WorkspaceTab[] = tabs.length ? tabs : [initialTab]
    const residentTabIdSet = new Set(residentTabIds)
    const frameTabs = orderWorkspaceTabsByStableIds(tabs, tabFrameOrder)
        .filter((tab) => tab.id === activeTabId || residentTabIdSet.has(tab.id))
    const activeTab = visibleTabs.find((tab) => tab.id === activeTabId) ?? visibleTabs[0]
    const activeNativePanel = usesNativeCommunications(activeTab.url) || (nativePanelsEnabled && Boolean(nativeWorkspaceRoute(activeTab.url, workspace.slug)))
    useLayoutEffect(() => { syncComposerViewportRef.current?.() }, [activeTabId, activeTab.url, mobileCommunicationsHost])
    const activeTabLoaded = loadedTabIds.has(activeTab.id)
    const canGoBack = activeTabLoaded && activeTab.historyIndex > 0
    const canGoForward = activeTabLoaded && activeTab.historyIndex < activeTab.history.length - 1
    const activeContextStatus = contextStatusByTab[activeTab.id]
    const activeContextSupported = activeContextStatus?.supported === true && relationshipContextMatchesRoute(activeContextStatus.url, activeTab.url)
    // Today layout: there is no client column at desktop width. The top bar's breadcrumb names the client a record
    // belongs to, and the client's own page (lib/client-page.ts) holds what the column showed. Below lg the context
    // sheet stays, opened from the strip, except on the client's own pages.
    const activeIsClientPage = layout === "today" && clientPageRelationshipId(activeTab.url, workspace.slug) !== null
    const activeContextOpen = activeContextSupported && layout !== "today" && (contextOpenByTab[activeTab.id] ?? true)
    // A phone's drawer is never open before the stored state is read (the names sidebar starts open from md up).
    const drawerOpen = sidebarOpen && (layout !== "today" || sidebarHydrated)
    const activeContextObstructed = contextObstructedByTab[activeTab.id] === true
    const activeRelationshipContext = activeContextSupported && !activeContextObstructed ? activeContextStatus?.context ?? null : null
    const activePathname = new URL(activeTab.url, typeof window === "undefined" ? "http://localhost" : window.location.origin).pathname
    const activeRouteLoading = routeLoadingTabId === activeTabId
    // Docked Comms: Today layout at desktop width only, for people who can open Communications. Narrower windows and
    // phones keep the full Communications destination, reached from the rail.
    const canDockChat = layout === "today" && todayWide && canAccessWorkspacePanel(workspacePanelByKey("communications"), workspaceRole, workspaceCapabilities)
    // The conversation list shows wherever the person is. One client's chat shows only beside that client's own
    // pages; elsewhere it is hidden (it reads nothing and suppresses nothing) until they return or close it.
    const dockShown = Boolean(dock && (dock.place === "drawer" || dock.place === "lead"
        || (!activeRouteLoading && activeRelationshipContext?.id === dock.relationshipId)))
    const openClientChat = useCallback((client: { id: string; title: string }) => {
        if (dock?.place === "column" && dock.relationshipId === client.id) return
        void changeDock({ place: "column", relationshipId: client.id, title: client.title })
    }, [dock, changeDock])
    useEffect(() => {
        // Docked where the panel is offered; otherwise the client's conversation in the full Communications destination.
        clientChatRef.current = (client) => {
            if (layout !== "today") return
            if (canDockChat) openClientChat(client)
            else void openWorkspaceTab(`/${workspace.slug}/communications?mode=clients&conversation=${encodeURIComponent(client.id)}`)
        }
    }, [layout, canDockChat, openClientChat, openWorkspaceTab, workspace.slug])
    useEffect(() => {
        // Docked where the panel is offered; otherwise the lead's conversation in the full Communications destination.
        leadChatRef.current = (lead) => {
            if (canDockChat) {
                if (dock?.place === "lead" && dock.conversationId === lead.conversationId) return
                void changeDock({ place: "lead", conversationId: lead.conversationId, title: lead.title })
            } else void openWorkspaceTab(`/${workspace.slug}/communications?mode=leads&nativeConversation=${encodeURIComponent(lead.conversationId)}`)
        }
    }, [canDockChat, changeDock, dock, openWorkspaceTab, workspace.slug])
    useEffect(() => {
        // The work area gives the docked panel its width only while the panel is on screen (globals.css).
        if (!dockShown) return
        document.body.dataset.workspaceDock = "shown"
        return () => { delete document.body.dataset.workspaceDock }
    }, [dockShown])
    // Today layout: a framed page reserves room for the client column only while the column is really beside it, so
    // nothing is left empty when the docked Comms panel takes that side.
    const todayFrameContextOpen = layout === "today" && activeContextSupported ? activeContextOpen && !dockShown : null
    useEffect(() => {
        if (todayFrameContextOpen === null) return
        postToTab(activeTab.id, { type: "context-set", open: todayFrameContextOpen })
    }, [todayFrameContextOpen, activeTab.id, activeTab.url, postToTab])
    const dockLoaded = dock !== null
    useEffect(() => {
        // Narrowing below desktop width, or losing access, releases the dock once it confirms its work is saved.
        if (canDockChat || !dockLoaded) return
        let current = true
        void Promise.resolve().then(() => { if (current) void changeDock(null) })
        return () => { current = false }
    }, [canDockChat, dockLoaded, changeDock])
    // Today layout: what the shell offers the pages it shows (components/workspace/TodayLayout.tsx).
    const todayShell = useMemo<TodayLayoutShell | null>(() => layout === "today" ? {
        open: (href) => { void openWorkspaceTab(href) },
        chat: canDockChat ? openClientChat : undefined,
    } : null, [layout, openWorkspaceTab, canDockChat, openClientChat])
    const todayHref = `/${workspace.slug}/queue`
    /**
     * Today layout: a rail destination is a place to return to, not a page to load again. Already there: go to its
     * first page. Open elsewhere: switch to it as it was left (a memory switch). Otherwise open it as a new resident.
     */
    function openTodayDestination(href: string) {
        if (isStandaloneBuilderHref(href)) { navigateWorkspaceDestination(href); return }
        const panel = workspacePanelForUrl(href, workspace.slug)
        const inPanel = (url: string) => panel !== null && workspacePanelForUrl(url, workspace.slug)?.key === panel.key
            && !workspaceRouteIsRecordDetail(url, workspace.slug, window.location.origin)
        const current = tabsRef.current.find((tab) => tab.id === activeTabIdRef.current)
        if (current && inPanel(current.url)) { void navigateActiveTab(href); return }
        const open = tabsRef.current.find((tab) => inPanel(tab.url))
        if (open) { void switchTab(open); return }
        void openWorkspaceTab(href)
    }
    function openRailDestination(item: RailDestination, event: ReactMouseEvent<HTMLAnchorElement>) {
        if (item.disabled) { event.preventDefault(); return }
        if (!online) {
            event.preventDefault()
            if (!activePathname.includes("/communications")) window.location.assign("/offline.html")
            closeSidebarAfterNavigation()
            return
        }
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        openTodayDestination(item.href)
        closeSidebarAfterNavigation()
    }
    const activeRailPath = activePathname.replace(/\/$/, "")
    const railToday: RailDestination = {
        key: "queue", label: "Today", href: todayHref, disabled: !online, icon: <WorkIcon />,
        active: activeRailPath === `/${workspace.slug}` || activeRailPath === todayHref || activeRailPath.startsWith(`${todayHref}/`),
    }
    // One way into each thing. Today is the queue and every client is their own row; Onboarding and Client Connections
    // are tabs on each client's page; Onboarding Builder and Admin are reached from Settings. Communications appears
    // only where the docked Comms panel is not offered. Someone who cannot open Clients keeps the two lists they can.
    const canOpenClients = sidebarItems.some((item) => item.key === "relationships")
    const railKeys = canOpenClients ? ["relationships", "campaigns", "communications", "library", "staff", "settings"]
        : ["onboarding", "client-connections", "communications", "library", "staff", "settings"]
    const settingsAreaHrefs = [`/${workspace.slug}/admin`]
    const railDestinations: RailDestination[] = layout === "today" ? sidebarItems
        .filter((item) => railKeys.includes(item.key) && (item.key !== "communications" || !canDockChat))
        .map((item) => ({
            key: item.key, label: item.key === "relationships" ? "Clients" : item.label, href: item.href, icon: item.icon, standalone: item.standalone,
            disabled: !online && item.key !== "communications",
            active: item.key === "relationships" ? activeRailPath === item.href
                : (item.key === "settings" ? [...item.activeHrefs, ...settingsAreaHrefs] : item.activeHrefs).some((href) => activeRailPath === href || activeRailPath.startsWith(`${href}/`)),
            badge: item.key === "communications" && !visibleTabs.some((tab) => workspaceTabIsCommunications(tab.url, workspace.slug, "http://localhost"))
                ? <UnreadMessageCount count={communicationsUnreadCount} loading={readProtocol === "device-v1" && !communicationsUnreadLoaded} label="unread Communications messages" /> : undefined,
        })) : []
    // Today layout: where the person is, for the top bar (lg up) and the strip (below lg). A client's page is
    // "Clients / name"; a record that belongs to a client adds its own title, and the first two parts are ways back.
    // Anywhere else the sections above the page come from its address (lib/workspace-breadcrumb.ts), for example
    // "Settings / SignalHouse / number"; each one the person may open is a way back.
    const clientsHref = `/${workspace.slug}/relationships`
    const todayTitle = activeRailPath === `/${workspace.slug}` || activeRailPath === todayHref ? "Today" : activeRailPath === clientsHref ? "Clients" : workspaceTabDisplayTitle(activeTab)
    const crumbClient = layout === "today" ? activeRelationshipContext : null
    // A client's page that reports no context (Connections) is still theirs: the address names the client.
    const activeClientId = activeRelationshipContext?.id ?? (layout === "today" ? clientPageRelationshipId(activeTab.url, workspace.slug) : null)
    // Plain data only: where a part leads is decided when it is pressed (openCrumb), not while rendering.
    const crumbClientName = crumbClient ? crumbClient.primary_person_name?.trim() || crumbClient.business_name?.trim() || "Client" : null
    const crumbParents = layout === "today" && !crumbClientName && !activeIsClientPage
        ? workspaceBreadcrumbParents(activeTab.url, workspace.slug, workspaceTabRecordParent(activeTab)) : []
    const todayCrumbs: Array<{ label: string; target?: TodayCrumbTarget }> = crumbClientName ? [
        { label: "Clients", target: canOpenClients ? "clients" : undefined },
        { label: crumbClientName, target: activeIsClientPage || !canOpenClients ? undefined : "client" },
        ...(activeIsClientPage ? [] : [{ label: todayTitle }]),
    ] : activeIsClientPage ? [
        { label: "Clients", target: canOpenClients ? "clients" : undefined },
        { label: todayTitle },
    ] : [
        ...crumbParents.map((part) => ({ label: part.label,
            target: part.destination === "queue" || railDestinations.some((item) => item.key === part.destination) ? part : undefined })),
        { label: todayTitle },
    ]
    function openCrumb(target: TodayCrumbTarget) {
        if (target === "clients") openTodayDestination(clientsHref)
        else if (target === "client") { if (activeClientId) void openWorkspaceTab(`${clientsHref}/${activeClientId}`) }
        // A section's first page opens the way the sidebar opens it; a page already open is switched to; anything
        // else is the way up from this page, in place, as the page's own link back would go.
        else if (target.root) openTodayDestination(target.href)
        else if (tabsRef.current.some((tab) => tab.url === normalizeWorkspaceUrl(target.href))) void openWorkspaceTab(target.href)
        else void navigateActiveTab(target.href)
    }
    const activeTabBusy = navigationStateByTab[activeTab.id]?.status === "loading" || refreshingTabIds.has(activeTab.id)
    // Phones in the Today layout: Comms is the full destination, reached from the bottom bar.
    const phoneBarCommsItem = layout === "today" ? sidebarItems.find((item) => item.key === "communications") : undefined
    const phoneBarComms = phoneBarCommsItem ? { href: phoneBarCommsItem.href, active: activeRailPath === phoneBarCommsItem.href || activeRailPath.startsWith(`${phoneBarCommsItem.href}/`) } : null
    const phoneBarClientsActive = activeRailPath === clientsHref || activeRailPath.startsWith(`${clientsHref}/`)
    // What the bar has no item of its own for: Library, Staff, Settings (and the two lists kept by someone who cannot open Clients).
    const phoneBarRest = railDestinations.filter((item) => item.key !== "relationships" && item.key !== "communications")
    const activeNavigation = navigationStateByTab[activeTabId]
    const activeBackgroundSaving = (backgroundMutationCounts[activeTabId] ?? 0) > 0
    const currentPresenceMember = workspaceMembers.find((member) => member.id === currentUserId) ?? { id: currentUserId, name: username, avatarSrc: avatarSrc ?? null }
    const profilePreviewMember = profileUserId ? workspaceMembers.find((member) => member.id === profileUserId) ?? null : null
    const workspacePresenceMembers = workspacePresenceRoster(workspaceMembers, activeWorkspaceUsers, currentUserId)

    useEffect(() => {
        if (!presenceSessionIdRef.current) presenceSessionIdRef.current = crypto.randomUUID()
        const supabase = createSupabaseBrowserClient()
        let disposed = false
        let reconnectTimeout: number | null = null
        let reconnectAttempt = 0
        let connecting = false
        let joining = false
        let realtimeToken: string | null = null
        let authTimer: number | null = null
        let channel: WorkspacePresenceChannel | null = null

        function updateState(state: WorkspacePresenceState, error: string | null = null) {
            if (disposed) return
            const previous = presenceStateRef.current
            presenceStateRef.current = state
            setPresenceState(state)
            setPresenceError(error)
            if (state !== "connecting" && state !== "live" && state !== previous) {
                void fetch(`/api/workspaces/${encodeURIComponent(workspace.slug)}/activity/presence`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ state, error, sessionId: presenceSessionIdRef.current }),
                    keepalive: true,
                }).catch(() => undefined)
            }
        }

        async function track(candidate: WorkspacePresenceChannel) {
            await candidate.track({
                sessionId: presenceSessionIdRef.current,
                userId: currentUserId,
                name: presenceIdentityRef.current.name,
                avatarSrc: presenceIdentityRef.current.avatarSrc,
                activePath: tabsRef.current.find((tab) => tab.id === activeTabIdRef.current)?.url ?? null,
                updatedAt: new Date().toISOString(),
            } satisfies WorkspacePresencePayload)
        }

        function scheduleReconnect(message: string) {
            if (disposed || reconnectTimeout !== null) return
            joining = false
            reconnectAttempt += 1
            const delay = [1000, 2000, 5000, 10_000, 30_000][Math.min(reconnectAttempt - 1, 4)]
            updateState(reconnectAttempt >= 5 ? "error" : "reconnecting", message)
            reconnectTimeout = window.setTimeout(() => {
                reconnectTimeout = null
                void connect()
            }, delay)
        }

        async function refreshRealtimeAuth() {
            const session = await supabase.auth.getSession()
            if (disposed) return
            const token = session.data.session?.access_token
            if (!token) { updateState("offline", "Sign in again to restore workspace presence."); return false }
            await supabase.realtime.setAuth(token)
            realtimeToken = token
            return true
        }

        async function connect() {
            if (disposed || connecting || joining) return
            connecting = true
            if (reconnectTimeout !== null) {
                window.clearTimeout(reconnectTimeout)
                reconnectTimeout = null
            }
            updateState(reconnectAttempt ? "reconnecting" : "connecting")
            try {
                if (channel) {
                    const previous = channel
                    channel = null
                    presenceChannelRef.current = null
                    await supabase.removeChannel(previous)
                }
                if (!await refreshRealtimeAuth()) return
                if (disposed) return
                const candidate = supabase.channel(workspacePresenceTopic(workspace.slug), {
                    config: { private: true, presence: { key: presenceSessionIdRef.current } },
                })
                channel = candidate
                presenceChannelRef.current = candidate
                joining = true
                candidate
                    .on("postgres_changes", { event: "*", schema: "public", table: "client_messages", filter: `workspace_id=eq.${workspace.id}` }, payload => invalidateUnreadSummary(workspace.id, currentUserId, unreadMessageEventKey("client", payload)))
                    .on("postgres_changes", { event: "*", schema: "public", table: "workspace_native_messages", filter: `workspace_id=eq.${workspace.id}` }, payload => invalidateUnreadSummary(workspace.id, currentUserId, unreadMessageEventKey("native", payload)))
                    .on("postgres_changes", { event: "*", schema: "public", table: "communication_read_cursors", filter: `workspace_id=eq.${workspace.id}` }, payload => {
                        const confirmed = normalizeChatReadUpdate({ workspaceId: workspace.id, userId: currentUserId, kind: "client" }, payload.new)
                        if (confirmed) publishChatRead(confirmed)
                        else if (payload.eventType === "DELETE") refreshCommunicationsUnread()
                    })
                    .on("postgres_changes", { event: "*", schema: "public", table: "workspace_native_read_cursors", filter: `workspace_id=eq.${workspace.id}` }, payload => {
                        const confirmed = normalizeChatReadUpdate({ workspaceId: workspace.id, userId: currentUserId, kind: "native" }, payload.new)
                        if (confirmed) publishChatRead(confirmed)
                        else if (payload.eventType === "DELETE") refreshCommunicationsUnread()
                    })
                    .on("presence", { event: "sync" }, () => {
                        if (disposed || channel !== candidate) return
                        setActiveWorkspaceUsers(visibleWorkspacePresence(candidate.presenceState<WorkspacePresencePayload>(), currentUserId, workspaceMembersRef.current))
                    })
                    .subscribe(async (status) => {
                        if (disposed || channel !== candidate) return
                        if (status === "SUBSCRIBED") {
                            joining = false
                            if (reconnectTimeout !== null) { window.clearTimeout(reconnectTimeout); reconnectTimeout = null }
                            reconnectAttempt = 0
                            updateState("live")
                            refreshCommunicationsUnread()
                            try {
                                await track(candidate)
                            } catch {
                                scheduleReconnect("Connected, but presence could not be announced.")
                            }
                        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
                            scheduleReconnect(`Workspace presence ${status.toLowerCase().replace(/_/g, " ")}.`)
                        }
                    })
            } catch (error) {
                scheduleReconnect(error instanceof Error ? error.message : "Workspace presence could not connect.")
            } finally {
                connecting = false
            }
        }

        function reconnectWhenAvailable() {
            if (document.visibilityState === "visible" && presenceStateRef.current !== "live") void connect()
        }

        const authSubscription = supabase.auth.onAuthStateChange((_event, session) => {
            if (!session?.access_token || disposed || session.access_token === realtimeToken) return
            if (authTimer !== null) window.clearTimeout(authTimer)
            authTimer = window.setTimeout(() => {
                authTimer = null
                if (disposed || session.access_token === realtimeToken) return
                void refreshRealtimeAuth().then(authenticated => {
                    if (authenticated && !disposed && presenceStateRef.current !== "live") void connect()
                }).catch(error => scheduleReconnect(error instanceof Error ? error.message : "Workspace presence authentication could not refresh."))
            }, 0)
        })
        window.addEventListener("online", reconnectWhenAvailable)
        window.addEventListener("focus", reconnectWhenAvailable)
        document.addEventListener("visibilitychange", reconnectWhenAvailable)
        void connect()

        return () => {
            disposed = true
            if (reconnectTimeout !== null) window.clearTimeout(reconnectTimeout)
            if (authTimer !== null) window.clearTimeout(authTimer)
            authSubscription.data.subscription.unsubscribe()
            window.removeEventListener("online", reconnectWhenAvailable)
            window.removeEventListener("focus", reconnectWhenAvailable)
            document.removeEventListener("visibilitychange", reconnectWhenAvailable)
            presenceChannelRef.current = null
            setActiveWorkspaceUsers([])
            if (channel) void supabase.removeChannel(channel)
        }
    }, [currentUserId, workspace.id, workspace.slug, refreshCommunicationsUnread])

    useEffect(() => {
        workspaceMembersRef.current = workspaceMembers
        presenceIdentityRef.current = { name: currentPresenceMember.name, avatarSrc: currentPresenceMember.avatarSrc }
        const channel = presenceChannelRef.current
        if (!channel || presenceState !== "live") return
        void channel.track({
            sessionId: presenceSessionIdRef.current,
            userId: currentUserId,
            name: currentPresenceMember.name,
            avatarSrc: currentPresenceMember.avatarSrc,
            activePath: activeTab.url,
            updatedAt: new Date().toISOString(),
        } satisfies WorkspacePresencePayload).catch(() => {
            presenceStateRef.current = "reconnecting"
            setPresenceState("reconnecting")
            setPresenceError("Workspace presence could not update the active page.")
        })
    }, [activeTab.url, currentPresenceMember.avatarSrc, currentPresenceMember.name, currentUserId, presenceState, workspaceMembers])

    useEffect(() => {
        if (presenceState !== "live") return
        markWorkspaceLaunch("presence_ready_ms")
        reportWorkspaceLaunch({
            stage: "presence",
            workspaceSlug: workspace.slug,
            initialUrl: initialTab.url,
            serverTiming: launchServerTiming,
        })
    }, [initialTab.url, launchServerTiming, presenceState, workspace.slug])

    async function retryActiveNavigation() {
        if (!activeNavigation) return
        const confirmDeparture = await prepareNativeLeave({ forceFrame: activeTabId })
        if (!confirmDeparture) return
        const committed = confirmDeparture(() => {
            beginTabNavigation(activeTabId, activeNavigation.requestedUrl)
            updateTabForShellNavigation(activeTabId, activeNavigation.requestedUrl)
            pendingNavigationRef.current.set(activeTabId, activeNavigation.requestedUrl)
            if (nativeRefs.current.has(activeTabId)) {
                // A timed-out native route remains mounted; repeating its URL
                // alone would not rerun the read effect. Refresh coalesces an
                // existing request and retries a settled failure.
                postToTab(activeTabId, { type: "retry" })
                return
            }
            ensureTabFrameLocation(activeTabId, activeNavigation.requestedUrl, "replace", true)
        })
        if (!committed) return
    }

    function viewCreatedRecord() {
        if (!creationNotice) return
        if (creationNoticeTimeoutRef.current) window.clearTimeout(creationNoticeTimeoutRef.current)
        creationNoticeTimeoutRef.current = null
        const { href } = creationNotice
        setCreationNotice(null)
        if (workspaceRouteIsRecordDetail(href, workspace.slug, window.location.origin)) openWorkspaceTab(href)
        else navigateActiveTab(href)
    }

    return <div ref={shellRootRef} data-workspace-shell-root data-workspace-layout={layout} data-communications-read-protocol={readProtocol} data-communications-workspace={workspace.id} data-communications-workspace-slug={workspace.slug} data-communications-user={currentUserId}>
        {/* Keep this stacking context above the sidebar so account and search popups remain clickable. */}
        {/* The sidebar's width is known before hydration, so the first paint is already laid out against it. */}
        {layout === "today" ? <style>{"@media (min-width: 768px) { :root { --workspace-sidebar-width: 3.25rem; } } @media (min-width: 1024px) { :root { --workspace-sidebar-width: 15rem; } }"}</style> : null}
        <header data-workspace-topbar className={`fixed left-0 top-0 z-[55] h-14 w-full border-b border-card-border bg-neutral-950 text-white ${layout === "today" && sidebarTransitionEnabled ? "transition-[left,width] duration-200 ease-out" : ""}`}>
            <div className="grid h-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(20rem,40rem)_minmax(0,1fr)] md:gap-4">
                <div className="flex min-w-0 items-center gap-2.5">
                    {/* Today layout from md up: the workspace's name heads the sidebar, and this corner says where you are. */}
                    <span className={layout === "today" ? "contents md:hidden" : "contents"}>
                        <WorkspaceLogo src={workspaceLogoSrc} name={workspace.name} />
                        <p className="min-w-0 truncate text-sm font-semibold text-neutral-100">{workspace.name}</p>
                    </span>
                    <button data-icon-button type="button" onClick={event => { event.currentTarget.focus({ preventScroll: true }); toggleSidebar() }} aria-label="Toggle sidebar" aria-expanded={sidebarOpen} className={`h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-400 transition hover:text-white md:h-8 md:w-8 ${layout === "today" ? "hidden md:inline-flex" : "inline-flex"}`}>
                        <SidebarIcon />
                    </button>
                    {layout === "today" ? <nav data-today-breadcrumb aria-label="Where you are" className="hidden min-w-0 items-center gap-1.5 text-sm lg:flex">
                        {todayCrumbs.map((crumb, index) => <Fragment key={`${index}:${crumb.label}`}>
                            {index ? <span aria-hidden="true" className="shrink-0 text-neutral-600">/</span> : null}
                            {index === todayCrumbs.length - 1 ? <span aria-current="page" className="min-w-0 truncate font-medium text-neutral-100">{crumb.label}</span>
                                : crumb.target ? <button type="button" data-icon-button onClick={() => openCrumb(crumb.target!)} className="min-w-0 shrink truncate rounded text-neutral-400 outline-none hover:text-neutral-100 focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]">{crumb.label}</button>
                                : <span className="min-w-0 shrink truncate text-neutral-400">{crumb.label}</span>}
                        </Fragment>)}
                        {activeTabBusy ? <span aria-label={navigationStateByTab[activeTab.id]?.status === "loading" ? "Loading" : "Refreshing"} className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-neutral-400" /> : null}
                    </nav> : null}
                </div>

                <div ref={desktopSearchRef} className="relative hidden min-w-0 items-center gap-1 md:flex">
                    <button data-icon-button type="button" onClick={goBack} disabled={!canGoBack} aria-label="Go back" className={navButtonClass}>
                        <ArrowLeftIcon />
                    </button>
                    <button data-icon-button type="button" onClick={goForward} disabled={!canGoForward} aria-label="Go forward" className={navButtonClass}>
                        <ArrowRightIcon />
                    </button>
                    <button data-icon-button type="button" onClick={reloadWorkspace} aria-label="Reload workspace" className={navButtonClass}>
                        <ReloadIcon />
                    </button>
                    <label className="relative block min-w-0 flex-1">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"><SearchIcon /></span>
                        <input ref={desktopSearchInputRef} value={query} role="combobox" aria-autocomplete="list" aria-expanded={searchOpen} aria-controls={`${searchMenuId}-desktop`} aria-activedescendant={searchOpen && search.state.status === "results" ? `${searchMenuId}-desktop-${search.state.selectedIndex}` : undefined} maxLength={200} onKeyDown={submitSearch} onChange={(event) => { setQuery(event.target.value); openDesktopSearch() }} onFocus={openDesktopSearch} aria-label="Search Betelgeze" placeholder="Search clients, work, files..." className="h-8 w-full rounded-lg border border-[var(--color-border-default)] bg-transparent px-3 pl-9 pr-16 text-sm text-neutral-300 outline-none transition placeholder:text-neutral-600 focus:border-neutral-600" />
                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-card-border px-1.5 py-0.5 text-[10px] leading-none text-neutral-500">{searchShortcutLabel}</span>
                    </label>
                    <WorkspacePresenceAvatars members={workspacePresenceMembers} state={presenceState} error={presenceError} onOpenProfile={setProfileUserId} max={layout === "today" ? 3 : undefined} />
                    <WorkspaceMutationStatus state={activeBackgroundSaving ? "saving" : backgroundMutationState} error={backgroundMutationError} />
                    {searchOpen && (
                        <div className="betelgeze-popup-enter absolute left-[6.5rem] right-0 top-11 z-[70] max-h-[32rem] overflow-hidden rounded-xl border border-card-border bg-[var(--color-surface-popup)] shadow-popup">
                            <div className="max-h-[32rem] overflow-y-auto">
                                <WorkspaceSearchResults id={`${searchMenuId}-desktop`} state={search.state} onChoose={chooseSearchResult} onRetry={search.retry} isStandalone={isStandaloneBuilderHref} />
                            </div>
                        </div>
                    )}
                </div>

                <div className={`flex items-center justify-end ${layout === "today" ? "gap-1 md:gap-2.5" : "gap-2.5"}`}>
                    <div ref={mobileSearchRef} className="md:hidden">
                        {/* Today layout: on a phone, search is in the top bar, where it is from md up. */}
                        {layout === "today" ? <button ref={mobileSearchTriggerRef} data-icon-button data-phone-search type="button" onClick={() => { if (searchOpen) setSearchOpen(false); else openMobileSearch() }} aria-label="Search Betelgeze" aria-expanded={searchOpen} className="inline-flex h-11 w-10 shrink-0 items-center justify-center rounded-full text-neutral-400 outline-none transition hover:text-white focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]">
                            <SearchIcon />
                        </button> : null}
                        {searchOpen && (
                            <div className="betelgeze-popup-enter fixed left-3 right-3 top-16 z-[70] max-h-[72vh] overflow-hidden rounded-xl border border-card-border bg-[var(--color-surface-popup)] shadow-popup">
                                <div className="border-b border-card-border p-3">
                                    <label className="relative block">
                                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"><SearchIcon /></span>
                                        <input ref={mobileSearchInputRef} value={query} role="combobox" aria-autocomplete="list" aria-expanded={searchOpen} aria-controls={`${searchMenuId}-mobile`} aria-activedescendant={searchOpen && search.state.status === "results" ? `${searchMenuId}-mobile-${search.state.selectedIndex}` : undefined} maxLength={200} onKeyDown={submitSearch} onChange={(event) => setQuery(event.target.value)} aria-label="Search Betelgeze" placeholder="Search clients, work, files..." className="h-11 w-full rounded-lg border border-[var(--color-border-default)] bg-transparent px-3 pl-10 text-base text-neutral-200 outline-none transition placeholder:text-neutral-600 focus:border-neutral-600" />
                                    </label>
                                </div>
                                <div className="max-h-[calc(72vh-4.25rem)] overflow-y-auto">
                                    <WorkspaceSearchResults id={`${searchMenuId}-mobile`} state={search.state} mobile onChoose={chooseSearchResult} onRetry={search.retry} isStandalone={isStandaloneBuilderHref} />
                                </div>
                            </div>
                        )}
                    </div>
                    {canDockChat ? <span className="hidden lg:inline-flex"><Button variant="secondary" size="sm" data-comms-button aria-expanded={dock?.place === "drawer"}
                        onClick={() => { void changeDock(dock?.place === "drawer" ? null : { place: "drawer" }) }}>Comms<UnreadMessageCount count={communicationsUnreadCount} loading={readProtocol === "device-v1" && !communicationsUnreadLoaded} label="unread Communications messages" /></Button></span> : null}
                    {layout === "today" ? (canCreateRelationship || canCreateLibraryItem || canCreateOkr) && <ListActionMenu allowBelow label="Create something new"
                        // From md up a labelled button; on a phone the plus alone, beside search.
                        triggerClassName="inline-flex h-11 w-10 shrink-0 items-center justify-center gap-1.5 rounded-full text-[13px] font-medium text-neutral-400 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] md:h-7 md:w-auto md:rounded-lg md:border md:border-white/[0.12] md:px-2.5 md:text-neutral-100 md:hover:bg-[var(--color-surface-hover)]"
                        trigger={<><svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2 md:h-4 md:w-4"><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg><span className="max-md:sr-only">New</span></>}
                        actions={[
                            canCreateRelationship && { label: "Relationship", onSelect: () => openCreate("relationship") },
                            canCreateLibraryItem && { label: "Work item", onSelect: () => openCreate("work-item") },
                            canCreateLibraryItem && { label: "Asset", onSelect: () => openCreate("asset") },
                            canCreateLibraryItem && { label: "Note", onSelect: () => openCreate("note") },
                            canCreateOkr && { label: "OKR", onSelect: () => openCreate("okr") },
                        ]} /> : <div className="hidden items-center gap-0.5 md:flex" aria-label="Create">
                        {canCreateRelationship && <button data-icon-button type="button" onClick={() => openCreate("relationship")} aria-label="Add relationship" title="Add relationship" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-400 transition hover:text-white md:h-9 md:w-9">
                            <RelationshipsIcon />
                        </button>}
                        {canCreateLibraryItem && <button data-icon-button type="button" onClick={() => openCreate("work-item")} aria-label="Add work item" title="Add work item" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-400 transition hover:text-white md:h-9 md:w-9">
                            <WorkIcon />
                        </button>}
                        {canCreateLibraryItem && <button data-icon-button type="button" onClick={() => openCreate("asset")} aria-label="Add asset" title="Add asset" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-400 transition hover:text-white md:h-9 md:w-9">
                            <AssetsIcon />
                        </button>}
                        {canCreateLibraryItem && <button data-icon-button type="button" onClick={() => openCreate("note")} aria-label="Add note" title="Add note" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-400 transition hover:text-white md:h-9 md:w-9">
                            <NoteIcon />
                        </button>}
                        {canCreateOkr && <button data-icon-button type="button" onClick={() => openCreate("okr")} aria-label="Create OKR" title="Create OKR" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-400 transition hover:text-white md:h-9 md:w-9">
                            <OkrIcon />
                        </button>}
                    </div>}
                    <WorkspaceOfflineStatus userId={currentUserId} />
                    <div className="flex h-9 items-center -space-x-2 md:space-x-0">
                        <div className="flex h-9 items-center md:hidden"><WorkspacePresenceAvatars members={workspacePresenceMembers} state={presenceState} error={presenceError} onOpenProfile={setProfileUserId} /></div>
                        <AccountMenu username={username} email={email} avatarSrc={avatarSrc} workspaceId={workspace.id} workspaceName={workspace.name} leaveAction={leaveAction} buttonClassName="relative z-20 h-9 w-9" />
                    </div>
                </div>
            </div>
        </header>

        {profileUserId ? <WorkspaceMemberProfileModal
            key={profileUserId}
            workspaceSlug={workspace.slug}
            userId={profileUserId}
            initialProfile={profilePreviewMember ? { displayName: profilePreviewMember.name, avatarSrc: profilePreviewMember.avatarSrc } : null}
            active={profileUserId === currentUserId || activeWorkspaceUsers.some((member) => member.userId === profileUserId)}
            canMessage={workspaceRole === "owner" || workspaceRole === "admin"}
            onClose={() => setProfileUserId(null)}
            onMessage={(userId) => { setProfileUserId(null); navigateActiveTab(`/${workspace.slug}/communications?mode=team&dm=${userId}`) }}
        /> : null}

        {createTarget ? <WorkspaceCreateModal
            key={createTarget}
            target={createTarget}
            initialAttachment={(() => {
                const activeUrl = tabs.find((tab) => tab.id === activeTabId)?.url
                if (!activeUrl) return null
                const query = new URL(activeUrl, "https://workspace.local").searchParams
                const owner = query.get("attachTo")
                const id = query.get("attachId")
                return query.get("create") === createTarget && (owner === "relationship" || owner === "work-item" || owner === "note") && id && /^[0-9a-f-]{36}$/i.test(id) ? { owner, id } : null
            })()}
            workspace={workspace}
            currentUserId={currentUserId}
            username={username}
            currentUserRole={workspaceRole}
            createRelationshipAction={createRelationshipAction}
            createWorkItemAction={createWorkItemAction}
            createAssetAction={createAssetAction}
            createNoteAction={createNoteAction}
            createOkrAction={createOkrAction}
            onClose={() => setCreateTarget(null)}
            onCreated={handleCreated}
        /> : null}


        <div data-workspace-tabbar className={`fixed top-14 z-40 h-11 border-b border-card-border bg-neutral-950 text-white ${sidebarTransitionEnabled ? "transition-[left,width] duration-200 ease-out" : ""}`}>
            <div className="flex h-full min-w-0 items-end gap-2 px-2 pt-1">
                <div className="relative h-full min-w-0 flex-1">
                {/* Below lg the strip says where the person is, in the top bar's words, and its earlier parts lead back. */}
                {layout === "today" ? <nav data-today-destination aria-label="Where you are" className="pointer-events-none absolute inset-0 flex min-w-0 items-center gap-1.5 px-2 pb-1 text-sm">
                    {todayCrumbs.map((crumb, index) => <Fragment key={`${index}:${crumb.label}`}>
                        {index ? <span aria-hidden="true" className="shrink-0 text-neutral-600">/</span> : null}
                        {index === todayCrumbs.length - 1 ? <span aria-current="page" className="min-w-0 truncate font-medium text-neutral-200">{crumb.label}</span>
                            : crumb.target ? <button type="button" data-icon-button onClick={() => openCrumb(crumb.target!)} className="pointer-events-auto inline-flex h-11 min-w-0 shrink items-center text-neutral-400 outline-none hover:text-neutral-100 focus-visible:underline"><span className="truncate">{crumb.label}</span></button>
                            : <span className="min-w-0 shrink truncate text-neutral-400">{crumb.label}</span>}
                    </Fragment>)}
                    {activeTabBusy ? <span aria-label={navigationStateByTab[activeTab.id]?.status === "loading" ? "Loading" : "Refreshing"} className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-neutral-400" /> : null}
                </nav> : null}
                <div ref={tabStripRef} role="tablist" aria-label="Workspace tabs" className="relative flex h-full min-w-0 flex-1 items-end gap-1 touch-pan-x overflow-x-auto overflow-y-hidden overscroll-x-contain md:overflow-hidden">
                    {visibleTabs.map((tab) => {
                        const active = tab.id === activeTabId
                        const dragging = tab.id === draggingTabId
                        const displayTitle = workspaceTabDisplayTitle(tab)
                        const communicationsTab = workspaceTabIsCommunications(tab.url, workspace.slug, "http://localhost")
                        return (
                            <div key={tab.id} className={`group flex h-9 min-w-32 max-w-56 shrink-0 items-center rounded-t-lg border px-2 text-sm transition-[opacity,background-color,border-color] duration-150 ${dragging ? "opacity-0" : ""} ${active ? "border-neutral-700 border-b-neutral-950 bg-neutral-950 text-white" : "border-transparent bg-neutral-900/55 text-neutral-400 hover:bg-[var(--color-surface-hover)] hover:text-neutral-200"}`}>
                                {editingTabId === tab.id ? (
                                    <input
                                        ref={tabTitleInputRef}
                                        value={editingTabTitle}
                                        maxLength={60}
                                        aria-label={`Rename ${displayTitle} tab`}
                                        onChange={(event) => setEditingTabTitle(event.target.value)}
                                        onBlur={() => saveTabRename(tab.id)}
                                        onKeyDown={(event) => {
                                            if (event.key === "Enter") event.currentTarget.blur()
                                            if (event.key === "Escape") {
                                                event.preventDefault()
                                                cancelTabRename()
                                            }
                                        }}
                                        className="h-7 min-w-0 flex-1 rounded border border-neutral-600 bg-black px-2 text-sm text-white outline-none focus:border-neutral-400"
                                    />
                                ) : <button
                                    ref={(node) => { if (node) tabButtonRefs.current.set(tab.id, node); else tabButtonRefs.current.delete(tab.id) }}
                                    role="tab"
                                    aria-selected={active}
                                    title={displayTitle}
                                    tabIndex={active ? 0 : -1}
                                    type="button"
                                    onPointerEnter={() => scheduleTabWarm(tab.id)}
                                    onPointerLeave={() => cancelScheduledTabWarm(tab.id)}
                                    onFocus={() => warmWorkspaceTab(tab.id)}
                                    onPointerDown={(event) => {
                                        warmWorkspaceTab(tab.id)
                                        beginTabDrag(event, tab.id)
                                    }}
                                    onPointerUp={(event) => handleTabTouchTap(event, tab)}
                                    onDoubleClick={(event) => {
                                        event.preventDefault()
                                        startTabRename(tab)
                                    }}
                                    onKeyDown={(event) => switchTabFromKeyboard(event, visibleTabs.indexOf(tab))}
                                    onClick={() => {
                                        if (suppressTabClickRef.current === tab.id) return
                                        switchTab(tab)
                                    }}
                                    className={`min-w-0 flex-1 touch-pan-x select-none truncate text-left [-webkit-touch-callout:none] ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
                                >
                                    <span className="flex min-w-0 items-center gap-1.5"><span className="truncate">{displayTitle}</span>{communicationsTab && !active ? <UnreadMessageCount count={communicationsUnreadCount} loading={readProtocol === "device-v1" && !communicationsUnreadLoaded} label="unread Communications messages" /> : null}{navigationStateByTab[tab.id]?.status === "loading" || refreshingTabIds.has(tab.id) ? <span aria-label={navigationStateByTab[tab.id]?.status === "loading" ? "Loading" : "Refreshing"} className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-neutral-400" /> : navigationStateByTab[tab.id]?.status === "error" ? <span aria-label="Navigation failed" className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-400" /> : null}</span>
                                </button>}
                                {visibleTabs.length > 1 && (
                                    <button data-icon-button type="button" onClick={() => closeTab(tab.id)} aria-label={`Close ${displayTitle} tab`} className="ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-neutral-500 opacity-80 transition hover:bg-neutral-800 hover:text-white group-hover:opacity-100">
                                        <span aria-hidden="true" className="text-base leading-none">×</span>
                                    </button>
                                )}
                            </div>
                        )
                    })}
                    <button data-icon-button type="button" onClick={addTab} disabled={!canAddTab} aria-label="Open new tab" className="mb-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-neutral-400 transition hover:bg-[var(--color-surface-hover)] hover:text-white disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-neutral-400">
                        <span aria-hidden="true" className="text-xl leading-none">+</span>
                    </button>
                </div>
                    {tabDragPreview && (
                        <div
                            aria-hidden="true"
                            className={`workspace-tab-drag-lift pointer-events-none absolute bottom-0 z-30 flex h-9 items-center rounded-t-lg border px-2 text-sm shadow-popup ${tabDragPreview.active ? "border-neutral-600 border-b-neutral-950 bg-neutral-950 text-white" : "border-neutral-700 bg-neutral-900 text-neutral-200"}`}
                            style={{ left: tabDragPreview.left, width: tabDragPreview.width }}
                        >
                            <span className="min-w-0 flex-1 truncate text-left">{tabDragPreview.title}</span>
                            <span className="ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center text-base leading-none text-neutral-400">×</span>
                        </div>
                    )}
                </div>
                <button data-icon-button type="button" onClick={toggleContextPanel} disabled={!activeContextSupported} aria-label={!activeContextSupported ? "Relationship context unavailable" : activeContextOpen ? "Hide relationship context" : "Show relationship context"} aria-pressed={activeContextSupported ? activeContextOpen : undefined} className="mb-1 hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-neutral-400 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:text-neutral-400 lg:inline-flex">
                    <ContextPanelIcon />
                </button>
                <button data-icon-button type="button" onClick={event => { event.currentTarget.focus({ preventScroll: true }); setSidebarOpen(false); setMobileContextKey(`${activeTab.id}:${activeTab.url}`) }} disabled={!activeContextSupported || activeContextObstructed || activeRouteLoading || activeIsClientPage} aria-label="Show relationship context" aria-haspopup="dialog" className="mb-1 inline-flex h-8 w-8 shrink-0 items-center justify-center text-neutral-400 hover:text-white disabled:opacity-30 lg:hidden">
                    <ContextPanelIcon />
                </button>
            </div>
        </div>

        <div data-workspace-tab-panels className={`fixed bottom-0 top-[6.25rem] z-30 overflow-hidden bg-neutral-950 ${sidebarTransitionEnabled ? "transition-[left,width] duration-200 ease-out" : ""}`}>
            <TodayLayoutProvider value={todayShell}>{frameTabs.map((tab) => mobileCommunicationsHost === null && communicationsLocation(tab.url, workspace.slug) ? null : usesNativeCommunications(tab.url) ? (
                <NativeCommunicationsTab key={`${currentUserId}:${workspace.id}:${tab.id}`} tab={tab} active={tab.id === activeTabId}
                    workspaceId={workspace.id} workspaceSlug={workspace.slug} userId={currentUserId} readProtocol={readProtocol} leadsEnabled={campaignsPilot && canAccessWorkspacePanel(CAMPAIGNS_PANEL, workspaceRole, workspaceCapabilities)} cache={communicationsCache}
                    accountCleared={clearedNativeAccount === nativeAccountScope} assignRef={assignNativeTabRef} onMessage={receiveNativeMessage} prepareNavigation={prepareNativePanelNavigation} />
            ) : nativePanelsEnabled && nativeWorkspaceRoute(tab.url, workspace.slug) ? (
                <NativeWorkspaceTab key={tab.id} tab={tab} active={tab.id === activeTabId}
                    contextOpen={layout === "today" ? false : contextOpenByTab[tab.id] ?? true} workspaceId={workspace.id} workspaceSlug={workspace.slug}
                    userId={currentUserId} cache={nativeCache} accountCleared={clearedNativeAccount === nativeAccountScope} scrollPositions={nativeScrollPositions} banner={nativeBanner} assignRef={assignNativeTabRef} onMessage={receiveNativeMessage} prepareNavigation={prepareNativePanelNavigation} />
            ) : (
                <WorkspaceTabFrame
                    readProtocol={readProtocol}
                    key={tab.id}
                    tab={tab}
                    active={tab.id === activeTabId}
                    assignRef={assignTabFrameRef}
                    onLoad={() => handleFrameLoad(tab.id)}
                    ready={loadedTabIds.has(tab.id)}
                />
            ))}</TodayLayoutProvider>
            {!activeNativePanel && (!loadedTabIds.has(activeTabId) || activeNavigation || activeRouteLoading) && (
                <div className="absolute inset-0 z-10 overflow-y-auto bg-neutral-950">
                    <WorkspacePanelChrome pathname={activePathname} banner={nativeBanner ?? <WorkspaceBannerPending />}>
                        <WorkspaceTabOpeningState url={activeTab.url} workspaceSlug={workspace.slug} detailPreview={activeTab.detailPreview} />
                    </WorkspacePanelChrome>
                </div>
            )}
            {tabsHydrated && activeNavigation?.status === "error" ? <div role="alert" className="absolute right-4 top-4 z-20 flex items-center gap-3 rounded-lg border border-red-500/30 bg-neutral-950/95 px-3 py-2 text-xs text-red-200 shadow-popup"><span>{activeNavigation.error}</span><button type="button" onClick={retryActiveNavigation} className="font-medium text-white underline decoration-neutral-600 underline-offset-2">Retry</button></div> : null}
        </div>

        {activeRelationshipContext && !activeRouteLoading && !activeIsClientPage && (
            <ShellRelationshipContextPanel
                key={`${activeTab.id}:${activeTab.url}`}
                desktopOpen={activeContextOpen && !dockShown}
                onChat={canDockChat ? () => openClientChat({ id: activeRelationshipContext.id, title: activeRelationshipContext.business_name?.trim() || activeRelationshipContext.primary_person_name }) : undefined}
                dense={layout === "today"}
                mobileOpen={mobileContextKey === `${activeTab.id}:${activeTab.url}`}
                onClose={() => setMobileContextKey(null)}
                currentUrl={activeTab.url}
                context={activeRelationshipContext}
                workspaceSlug={workspace.slug}
                onNavigate={(href) => { setMobileContextKey(null); navigateActiveTab(href) }}
                workspaceCapabilities={workspaceCapabilities}
            />
        )}

        {dock ? <aside data-workspace-docked-chat={dock.place} aria-label={dock.place === "drawer" ? "Comms" : `Chat with ${dock.title}`} inert={!dockShown}
            onKeyDown={event => { if (event.key === "Escape" && dock.place === "drawer") void changeDock(null) }}
            className={`fixed bottom-0 right-0 top-14 z-[35] w-[var(--workspace-dock-width)] flex-col overflow-hidden border-l border-card-border bg-neutral-950 text-white ${dockShown ? "hidden lg:flex" : "hidden"}`}>
            <header className="shrink-0 border-b border-card-border px-4 py-1.5">
                <div className="flex min-h-8 items-center gap-2">
                    <h2 className="min-w-0 flex-1 truncate text-sm font-medium">{dock.place === "drawer" ? "Comms" : dock.title}</h2>
                    <button data-icon-button type="button" onClick={() => void changeDock(null)} aria-label={dock.place === "drawer" ? "Close Comms" : "Close chat"} className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-xl text-neutral-400 hover:text-white">×</button>
                </div>
                {dockNotice ? <p role="alert" className="mt-1 text-xs leading-5 text-red-200">{dockNotice}</p> : null}
            </header>
            <DockedCommunications key={dock.place === "drawer" ? "drawer" : dock.place === "lead" ? `lead:${dock.conversationId}` : dock.relationshipId} handle={dockHandleRef} shown={dockShown}
                url={dock.place === "drawer" ? `/${workspace.slug}/communications` : dock.place === "lead" ? `/${workspace.slug}/communications?mode=leads&nativeConversation=${encodeURIComponent(dock.conversationId)}` : `/${workspace.slug}/communications?mode=clients&conversation=${encodeURIComponent(dock.relationshipId)}`}
                label={dock.place === "drawer" ? "Comms" : `Chat with ${dock.title}`} workspaceSlug={workspace.slug} readProtocol={readProtocol}
                onOpenDestination={(href) => { void openWorkspaceTab(href) }} />
        </aside> : null}

        {activeRouteLoading && !activeNativePanel && <LoadingOverlay />}

        {layout === "today" ? <PhoneBottomBar items={[
            { key: "today", label: "Today", icon: <WorkIcon />, active: railToday.active && !phoneMoreOpen, onSelect: () => { setPhoneMoreOpen(false); openTodayDestination(todayHref) } },
            // Clients is the Clients page, and stays current on a client's own page.
            ...(canOpenClients ? [{ key: "clients", label: "Clients", icon: <RelationshipsIcon />, disabled: !online, active: phoneBarClientsActive && !phoneMoreOpen, onSelect: () => { setPhoneMoreOpen(false); openTodayDestination(clientsHref) } }] : []),
            ...(phoneBarComms ? [{ key: "comms", label: "Comms", icon: <CommunicationsIcon />, active: phoneBarComms.active && !phoneMoreOpen, onSelect: () => { setPhoneMoreOpen(false); openTodayDestination(phoneBarComms.href) },
                badge: phoneBarComms.active ? undefined : <UnreadMessageCount count={communicationsUnreadCount} loading={readProtocol === "device-v1" && !communicationsUnreadLoaded} label="unread Communications messages" /> }] : []),
            // Everything else is behind More, which reads as current while one of its destinations is in front.
            ...(phoneBarRest.length ? [{ key: "more", label: "More", icon: <MoreIcon />, expanded: phoneMoreOpen, active: !phoneMoreOpen && phoneBarRest.some((item) => item.active), onSelect: () => setPhoneMoreOpen((open) => !open) }] : []),
        ]} onCloseMenu={() => setPhoneMoreOpen(false)} menu={phoneMoreOpen ? <>
            {phoneBarRest.map((item) => <RailDestinationRow key={item.key} item={item} onOpen={(entry, event) => { openRailDestination(entry, event); if (!entry.disabled) setPhoneMoreOpen(false) }} />)}
            {/* The active destination's own history: on a phone it has no room in the top bar. */}
            <div className="mt-1 grid grid-cols-2 gap-1 border-t border-card-border pt-1.5">
                <button type="button" data-icon-button onClick={() => { goBack(); setPhoneMoreOpen(false) }} disabled={!canGoBack} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md text-sm text-neutral-400 outline-none hover:bg-[var(--color-surface-hover)] hover:text-neutral-100 disabled:opacity-30"><ArrowLeftIcon />Back</button>
                <button type="button" data-icon-button onClick={() => { goForward(); setPhoneMoreOpen(false) }} disabled={!canGoForward} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md text-sm text-neutral-400 outline-none hover:bg-[var(--color-surface-hover)] hover:text-neutral-100 disabled:opacity-30">Forward<ArrowRightIcon /></button>
            </div>
        </> : null} /> : null}

        {creationNotice ? <WorkspaceSuccessNotice label={creationNotice.label} actionLabel="View" onAction={viewCreatedRecord} /> : null}

        {drawerOpen && layout !== "today" && <button data-workspace-sidebar-dismiss type="button" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)} className="fixed inset-x-0 bottom-0 top-14 z-[45] cursor-default md:hidden" />}

        <aside data-workspace-sidebar data-client-rail={layout === "today" ? "" : undefined} data-collapsed={!sidebarIsDrawer && !sidebarOpen ? "true" : "false"} aria-hidden={sidebarIsDrawer && !drawerOpen} className={`fixed left-2 top-16 z-50 h-[calc(100dvh-4.5rem)] w-[17rem] overflow-hidden border-card-border ${layout === "today"
            // Today layout: a flush column of names from md up (a hairline, no box). Below md there is no sidebar: the
            // phone bottom bar holds the destinations, and search and New are in the top bar.
            ? `max-md:hidden md:left-0 md:top-0 md:h-dvh md:border-r md:bg-[var(--color-surface-canvas)] ${!sidebarOpen ? "md:w-[3.25rem]" : sidebarHydrated ? "md:w-60" : "md:w-[3.25rem] lg:w-60"}`
            : `rounded-2xl border bg-[var(--color-surface-popup)] shadow-popup ${sidebarOpen ? "" : "md:w-16"}`} ${sidebarTransitionEnabled ? "transition-[transform,visibility,width] duration-200 ease-out max-md:duration-[240ms] max-md:ease-[cubic-bezier(0.22,1,0.36,1)]" : ""} ${drawerOpen ? "translate-x-0" : "max-md:invisible max-md:-translate-x-[calc(100%+1rem)]"}`}>
            <nav className={`flex h-full touch-pan-y flex-col gap-2 overflow-y-auto overscroll-contain px-4 py-5 md:overflow-visible md:overscroll-auto ${layout === "today" ? "md:gap-0 md:px-2 md:pb-2 md:pt-0" : `md:gap-1 md:py-4 ${sidebarOpen ? "md:px-3" : "md:px-2"}`}`}>
                {layout === "today" ? <div data-sidebar-identity className="hidden h-14 shrink-0 items-center gap-2.5 px-2 md:flex">
                    <WorkspaceLogo src={workspaceLogoSrc} name={workspace.name} size="sm" />
                    <p data-rail-label className="min-w-0 truncate text-sm font-semibold text-neutral-100">{workspace.name}</p>
                </div> : null}
                {layout === "today" ? null : <div className="flex h-10 items-center border-b border-card-border pb-2 md:hidden">
                    <button data-icon-button type="button" onClick={() => { goBack(); closeSidebarAfterNavigation() }} disabled={!canGoBack} aria-label="Go back" className={navButtonClass}>
                        <ArrowLeftIcon />
                    </button>
                    <button data-icon-button type="button" onClick={() => { goForward(); closeSidebarAfterNavigation() }} disabled={!canGoForward} aria-label="Go forward" className={navButtonClass}>
                        <ArrowRightIcon />
                    </button>
                    <button ref={mobileSearchTriggerRef} data-icon-button type="button" onClick={openMobileSearch} aria-label="Search Betelgeze" className={`${navButtonClass} ml-auto`}>
                        <SearchIcon />
                    </button>
                </div>}
                {layout === "today" ? <ClientRail workspaceSlug={workspace.slug} userId={currentUserId} activePath={activePathname.replace(/\/$/, "")} activeClientId={activeClientId} online={online}
                    today={railToday} destinations={campaignsPilot ? railDestinations.filter(item => item.key !== "campaigns") : railDestinations} refreshKey={clientRailRevision}
                    campaigns={campaignsPilot && sidebarItems.some(item => item.key === "campaigns") ? <CampaignRail workspaceSlug={workspace.slug} userId={currentUserId} activePath={activePathname.replace(/\/$/, "")} online={online} onOpen={(href) => { void openWorkspaceTab(href); closeSidebarAfterNavigation() }} /> : undefined}
                    onOpenClient={(href) => { void openWorkspaceTab(href); closeSidebarAfterNavigation() }} onOpenDestination={openRailDestination} /> : sidebarItems.map((item) => {
                    const offlineBlocked = !online && !item.href.includes("/communications")
                    const active = item.activeHrefs?.some((href) => activePathname === href || activePathname.startsWith(`${href}/`))
                        ?? (item.href === defaultWorkspaceUrl
                        ? activePathname === defaultWorkspaceUrl
                        : activePathname === item.href || activePathname.startsWith(`${item.href}/`))
                    const itemClassName = `relative flex min-h-12 items-center gap-3 rounded-lg px-4 text-base transition md:min-h-10 md:text-sm ${sidebarOpen ? "md:px-3" : "md:justify-center md:px-0"} ${active ? "bg-white/[0.06] text-white" : "text-neutral-400 hover:bg-[var(--color-surface-hover)] hover:text-white"}`

                    return (
                        <Link key={item.key} aria-disabled={offlineBlocked} title={offlineBlocked ? "Connect to open this panel" : !sidebarIsDrawer && !sidebarOpen ? item.label : undefined} href={item.href} target={item.standalone ? "_blank" : undefined} rel={item.standalone ? "noopener noreferrer" : undefined} data-global-loading="false" onClick={(event) => { if (offlineBlocked) { event.preventDefault(); return }; if (!online) { event.preventDefault(); if (!activePathname.includes("/communications")) window.location.assign("/offline.html"); closeSidebarAfterNavigation(); return }; if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); navigateWorkspaceDestination(item.href); closeSidebarAfterNavigation() }} className={`${itemClassName} ${offlineBlocked ? "opacity-40 cursor-not-allowed" : ""}`}>
                            <span className="shrink-0">{item.icon}</span>
                            <span className={`min-w-0 flex-1 truncate ${sidebarOpen ? "" : "md:sr-only"}`}>{item.label}</span>
                            {item.key === "communications" && !visibleTabs.some(tab => workspaceTabIsCommunications(tab.url, workspace.slug, "http://localhost")) ? <span className={sidebarOpen ? undefined : "md:absolute md:right-0.5 md:top-0.5"} title={communicationsUnreadStale ? "Unread count may be out of date; reconnect to update." : undefined}><UnreadMessageCount count={communicationsUnreadCount} loading={readProtocol === "device-v1" && !communicationsUnreadLoaded} label="unread Communications messages" /></span> : null}
                        </Link>
                    )
                })}
                <div className="mt-auto border-t border-card-border pt-3 md:hidden">
                    {canCreateRelationship && <button type="button" onClick={() => { openCreate("relationship"); closeSidebarAfterNavigation() }} className="flex min-h-10 w-full items-center gap-3 rounded-lg px-4 text-left text-sm text-neutral-500 transition hover:bg-[var(--color-surface-hover)] hover:text-neutral-200">
                        <RelationshipsIcon />
                        <span>Add relationship</span>
                    </button>}
                    {canCreateLibraryItem && <button type="button" onClick={() => { openCreate("work-item"); closeSidebarAfterNavigation() }} className="flex min-h-10 w-full items-center gap-3 rounded-lg px-4 text-left text-sm text-neutral-500 transition hover:bg-[var(--color-surface-hover)] hover:text-neutral-200">
                        <WorkIcon />
                        <span>Add work item</span>
                    </button>}
                    {canCreateLibraryItem && <button type="button" onClick={() => { openCreate("asset"); closeSidebarAfterNavigation() }} className="flex min-h-10 w-full items-center gap-3 rounded-lg px-4 text-left text-sm text-neutral-500 transition hover:bg-[var(--color-surface-hover)] hover:text-neutral-200">
                        <AssetsIcon />
                        <span>Add asset</span>
                    </button>}
                    {canCreateLibraryItem && <button type="button" onClick={() => { openCreate("note"); closeSidebarAfterNavigation() }} className="flex min-h-10 w-full items-center gap-3 rounded-lg px-4 text-left text-sm text-neutral-500 transition hover:bg-[var(--color-surface-hover)] hover:text-neutral-200">
                        <NoteIcon />
                        <span>Add note</span>
                    </button>}
                    {canCreateOkr && <button type="button" onClick={() => { openCreate("okr"); closeSidebarAfterNavigation() }} className="flex min-h-10 w-full items-center gap-3 rounded-lg px-4 text-left text-sm text-neutral-500 transition hover:bg-[var(--color-surface-hover)] hover:text-neutral-200">
                        <OkrIcon />
                        <span>Create OKR</span>
                    </button>}
                </div>
            </nav>
        </aside>
    </div>
}
