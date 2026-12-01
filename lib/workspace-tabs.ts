import type { CommunicationReadProtocol } from "./communications/read-protocol"
import type { WorkspaceDetailPreview } from "@/lib/workspace-detail-preview"
import type { RelationshipContextDestination, RelationshipContextPerson, RelationshipContextService } from "./relationship-context"

export const WORKSPACE_TAB_FRAME_PARAM = "__betelgeze_tab"
export const WORKSPACE_TAB_REDIRECT_PARAM = "__betelgeze_redirect"
export const WORKSPACE_TAB_FRAME_NAME_PREFIX = "betelgeze-tab:"
export const WORKSPACE_TAB_MESSAGE_SOURCE = "betelgeze-workspace-tabs"
export const WORKSPACE_TAB_VISIBILITY_EVENT = "betelgeze:workspace-tab-visibility"

export type WorkspaceInitialTab = {
    id: string
    title: string
    url: string
    history: string[]
    historyIndex: number
    seenRevision: number
}

export type WorkspaceTabParentMessage = {
    source: typeof WORKSPACE_TAB_MESSAGE_SOURCE
    target: "frame"
    tabId: string
    type: "activate" | "navigate" | "traverse" | "context-set" | "probe" | "prepare-departure" | "retry"
    url?: string
    refresh?: boolean
    active?: boolean
    open?: boolean
    requestId?: string
    documentId?: string
    checkpointOnly?: boolean
}

export type WorkspaceTabFrameMessage = {
    source: typeof WORKSPACE_TAB_MESSAGE_SOURCE
    target: "host"
    tabId: string
    type: "navigation-intent" | "navigation-intent-end" | "meaningful-ready" | "navigation-failed" | "history-step" | "record-title" | "location" | "location-replace" | "mutation" | "action-start" | "action-end" | "mutation-start" | "mutation-end" | "refresh-start" | "refresh-end" | "context-status" | "context-obstruction" | "navigation-start" | "open-tab" | "client-chat" | "lead-chat" | "reopen-closed-tab" | "communications-unread" | "departure-ready"
    url?: string
    relationshipId?: string | null
    /** "lead-chat": the lead's conversation in Comms → Leads (docs/comms-leads.md). */
    conversationId?: string
    contextSupported?: boolean
    context?: WorkspaceTabRelationshipContext | null
    contextObstructed?: boolean
    historyDelta?: -1 | 1
    unreadCount?: number
    title?: string
    /** "record-title": the record the page sits under, when its address holds only that record's id. */
    parentTitle?: string
    detailPreview?: WorkspaceDetailPreview
    mutationId?: string
    mutationFailed?: boolean
    mutationError?: string
    intentSequence?: number
    replace?: boolean
    interactionOutcome?: "failed" | "aborted"
    requestId?: string
    documentId?: string
    safe?: boolean
    failureReason?: "drafts"
    retainedUrl?: string
    replacedUrl?: string
}

export function workspaceTabIsCommunications(value: string, workspaceSlug: string, origin: string) {
    const parsed = new URL(value, origin)
    return parsed.origin === new URL(origin).origin && parsed.pathname === `/${workspaceSlug}/communications`
}

export type WorkspaceTabContextMetric = {
    label: string
    value: string | number
}

export type WorkspaceTabRelationshipContext = {
    id: string
    primary_person_name: string
    primary_email: string | null
    primary_phone: string | null
    business_name: string | null
    website_url: string | null
    industry_value: string | null
    location_value: string | null
    source_label: string | null
    primary_contact_role: string | null
    notes_summary: string | null
    lifecycle_phase: string
    metrics: WorkspaceTabContextMetric[]
    services?: RelationshipContextService[]
    manager?: RelationshipContextPerson | null
    servicesHasMore?: boolean
    teamUnavailable?: boolean
    allowedDestinations?: RelationshipContextDestination[]
    /** Today layout: the client's own pages this person may open, which become the tabs of the client's page. */
    clientTabs?: RelationshipContextDestination[]
}

export function normalizeWorkspaceUrl(value: string, workspaceSlug: string, origin: string) {
    const parsed = new URL(value, origin)
    parsed.searchParams.delete("readProtocol")
    parsed.searchParams.delete(WORKSPACE_TAB_FRAME_PARAM)
    parsed.searchParams.delete(WORKSPACE_TAB_REDIRECT_PARAM)
    const search = parsed.search
    const hash = parsed.hash
    const path = parsed.pathname
    const defaultWorkspaceUrl = `/${workspaceSlug}`
    const dashboardMatch = path.match(new RegExp(`^/dashboard/${workspaceSlug}(?:/(.*))?$`, "i"))

    if (dashboardMatch) return `${defaultWorkspaceUrl}${dashboardMatch[1] ? `/${dashboardMatch[1]}` : ""}${search}${hash}`
    return `${path}${search}${hash}`
}

export function workspaceTabFrameUrl(value: string, tabId: string, origin: string, readProtocol?: CommunicationReadProtocol) {
    const parsed = new URL(value, origin)
    parsed.searchParams.set(WORKSPACE_TAB_FRAME_PARAM, tabId)
    if (readProtocol && /\/communications\/?$/.test(parsed.pathname)) parsed.searchParams.set("readProtocol", readProtocol)
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
}

/** Preserve a framed server redirect's identity and original requested route. */
export function workspaceTabRedirectUrl(destination: string, currentPath: string | null, origin = "http://localhost") {
    if (!currentPath) return destination
    const source = new URL(currentPath, origin)
    const target = new URL(destination, origin)
    const tabId = source.searchParams.get(WORKSPACE_TAB_FRAME_PARAM)
    if (!tabId || source.origin !== new URL(origin).origin || target.origin !== source.origin) return destination
    source.searchParams.delete(WORKSPACE_TAB_FRAME_PARAM)
    // A later redirect must never nest the previous internal URL in itself.
    source.searchParams.delete(WORKSPACE_TAB_REDIRECT_PARAM)
    target.searchParams.set(WORKSPACE_TAB_FRAME_PARAM, tabId)
    target.searchParams.set(WORKSPACE_TAB_REDIRECT_PARAM, `${source.pathname}${source.search}${source.hash}`)
    return `${target.pathname}${target.search}${target.hash}`
}

/** Only the requested route's real, same-origin document can replace its URL. */
export function workspaceTabRedirectMatches(input: {
    actualUrl: string; destination: string; source: string; expectedUrl?: string
    tabId: string; workspaceSlug: string; origin: string
}) {
    try {
        const { actualUrl, destination, source, expectedUrl, tabId, workspaceSlug, origin } = input
        if (!expectedUrl) return false
        const base = new URL(origin).origin
        if (new URL(source, origin).origin !== base || new URL(destination, origin).origin !== base) return false
        return normalizeWorkspaceUrl(source, workspaceSlug, origin) === normalizeWorkspaceUrl(expectedUrl, workspaceSlug, origin)
            && workspaceTabFrameMatchesUrl(actualUrl, destination, tabId, origin)
    } catch { return false }
}

export function workspaceTabTitleForUrl(value: string, workspaceSlug: string) {
    const parsed = new URL(value, "http://localhost")
    const defaultWorkspaceUrl = `/${workspaceSlug}`
    const path = parsed.pathname
    const suffix = path === defaultWorkspaceUrl
        ? ""
        : path.startsWith(`${defaultWorkspaceUrl}/`)
            ? path.slice(defaultWorkspaceUrl.length + 1)
            : path.replace(/^\//, "")

    if (!suffix || suffix === "relationships") return "Relationships"
    if (suffix.startsWith("relationships/")) return "Relationship"
    if (suffix === "onboarding") return "Onboarding"
    if (suffix.startsWith("onboarding/")) return "Onboarding Detail"
    if (suffix === "work") return "Fulfilment"
    if (suffix.startsWith("work/")) return "Fulfilment Detail"
    if (suffix === "client-connections") return "Client Connections"
    if (suffix === "queue") return "Work Queue"
    if (suffix === "queue/attention") return "Needs attention"
    if (suffix === "work-items") return "Work Items"
    if (suffix.startsWith("work-items/")) return "Work Item"
    if (suffix === "sops") return "SOPs"
    if (suffix.startsWith("sops/")) return "SOP"
    if (suffix === "assets") return "Assets"
    if (suffix.startsWith("assets/")) return "Asset"
    if (suffix === "notes") return "Notes"
    if (suffix.startsWith("notes/")) return "Note"
    if (suffix === "communications") return "Communications"
    if (suffix.startsWith("communications/")) return "Communication"
    if (suffix === "leadgen") return "Lead Gen"
    if (suffix === "leadgen/new") return "New Poll"
    if (suffix.startsWith("leadgen/poll/")) return "Saved Poll"
    if (suffix.startsWith("leadgen/company/")) return "Saved Lead"
    if (suffix === "leadgen/polls") return "Polls"
    if (suffix === "admin") return "Admin"
    if (suffix === "admin/activity") return "Activity"
    if (suffix.startsWith("admin/activity/")) return "Activity event"
    if (suffix === "admin/okrs") return "OKRs"
    if (suffix.startsWith("admin/okrs/")) return "OKR"
    if (suffix === "admin/maintenance") return "Maintenance"
    if (suffix === "settings") return "Settings"
    if (suffix === "settings/signalhouse") return "SignalHouse"
    if (suffix.startsWith("settings/signalhouse/numbers/")) return "Number"
    if (suffix === "campaigns") return "Campaigns"
    if (suffix === "campaigns/new") return "New campaign"
    if (/^campaigns\/[^/]+\/sources\//.test(suffix)) return "Source"
    if (/^campaigns\/[^/]+\/leads\//.test(suffix)) return "Lead"
    if (/^campaigns\/[^/]+\/flows\//.test(suffix)) return "Text flow"
    if (suffix.startsWith("campaigns/")) return "Campaign"
    if (suffix === "staff") return "Staff"
    if (suffix.startsWith("staff/")) return "Staff member"
    if (suffix === "users") return "Users"
    return suffix.split("/")[0]?.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) || "Tab"
}

export function workspaceTabIdFromUrl(value: string | null, origin = "http://localhost") {
    if (!value) return null
    try {
        const tabId = new URL(value, origin).searchParams.get(WORKSPACE_TAB_FRAME_PARAM)?.trim()
        return tabId || null
    } catch {
        return null
    }
}

export function isWorkspaceOnboardingBuilderUrl(value: string, workspaceSlug: string, origin: string) {
    const parsed = new URL(value, origin)
    return parsed.origin === new URL(origin).origin
        && parsed.pathname === `/${workspaceSlug}/onboarding-builder`
}

export function workspaceRouteIsRecordDetail(value: string, workspaceSlug: string, origin: string) {
    const parsed = new URL(value, origin)
    if (parsed.origin !== new URL(origin).origin) return false
    const prefix = `/${workspaceSlug}/`
    if (!parsed.pathname.startsWith(prefix)) return false
    const segments = parsed.pathname.slice(prefix.length).split("/").filter(Boolean)
    if (segments.length === 2 && ["relationships", "onboarding", "work", "work-items", "assets", "notes", "staff"].includes(segments[0])) return true
    return segments.length === 3
        && ((segments[0] === "leadgen" && ["poll", "company"].includes(segments[1]))
            || (segments[0] === "admin" && ["activity", "okrs"].includes(segments[1])))
}

export function workspaceTabFrameMatchesUrl(actualValue: string, desiredValue: string, tabId: string, origin: string) {
    const actual = new URL(actualValue, origin)
    const desired = new URL(workspaceTabFrameUrl(desiredValue, tabId, origin), origin)
    // Protocol is a mounted-shell transport choice, not a navigable location.
    actual.searchParams.delete("readProtocol")
    desired.searchParams.delete("readProtocol")
    actual.searchParams.sort()
    desired.searchParams.sort()
    return actual.origin === desired.origin
        && actual.pathname === desired.pathname
        && actual.search === desired.search
        && actual.hash === desired.hash
}

export function workspaceTabContextStorageKey(workspaceSlug: string, tabId: string) {
    return `betelgeze:client-context:${workspaceSlug}:${tabId}:open`
}

export function workspaceRouteCanShowRelationshipContext(value: string, workspaceSlug: string, origin: string) {
    if (!workspaceRouteIsRecordDetail(value, workspaceSlug, origin)) return false
    const section = new URL(value, origin).pathname.slice(`/${workspaceSlug}/`.length).split("/")[0]
    // Asset and work-item details also publish their authorized relationship.
    return ["relationships", "onboarding", "work", "assets", "work-items"].includes(section)
}

export function isReopenClosedTabShortcut(event: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">) {
    return event.key.toLowerCase() === "t"
        && event.shiftKey
        && !event.altKey
        && (event.metaKey || event.ctrlKey)
}

export function workspaceTabHistoryStep(history: string[], historyIndex: number, step: -1 | 1) {
    const nextIndex = historyIndex + step
    if (nextIndex < 0 || nextIndex >= history.length) return null
    return { historyIndex: nextIndex, url: history[nextIndex] }
}

export function appendWorkspaceTabHistory(history: string[], historyIndex: number, url: string, limit = 50) {
    const nextHistory = [...history.slice(0, historyIndex + 1), url]
    const boundedLimit = Math.max(2, limit)
    const boundedHistory = nextHistory.length > boundedLimit
        ? [nextHistory[0], ...nextHistory.slice(-(boundedLimit - 1))]
        : nextHistory
    return { history: boundedHistory, historyIndex: boundedHistory.length - 1 }
}

export function insertWorkspaceTabAfter<T extends { id: string }>(tabs: T[], tab: T, sourceTabId: string) {
    const sourceIndex = tabs.findIndex((candidate) => candidate.id === sourceTabId)
    const insertionIndex = sourceIndex < 0 ? tabs.length : sourceIndex + 1
    return [...tabs.slice(0, insertionIndex), tab, ...tabs.slice(insertionIndex)]
}

export function reorderWorkspaceTabs<T extends { id: string }>(tabs: T[], tabId: string, insertionIndex: number) {
    const tab = tabs.find((candidate) => candidate.id === tabId)
    if (!tab) return tabs
    const remaining = tabs.filter((candidate) => candidate.id !== tabId)
    const boundedIndex = Math.min(Math.max(insertionIndex, 0), remaining.length)
    const reordered = [
        ...remaining.slice(0, boundedIndex),
        tab,
        ...remaining.slice(boundedIndex),
    ]
    return reordered.every((candidate, index) => candidate.id === tabs[index]?.id) ? tabs : reordered
}

export function orderWorkspaceTabsByStableIds<T extends { id: string }>(tabs: T[], stableIds: string[]) {
    const positions = new Map(stableIds.map((id, index) => [id, index]))
    return tabs
        .map((tab, index) => ({ tab, index }))
        .sort((a, b) => (positions.get(a.tab.id) ?? stableIds.length + a.index) - (positions.get(b.tab.id) ?? stableIds.length + b.index))
        .map(({ tab }) => tab)
}

export function normalizeWorkspaceTabCustomTitle(value: string, maxLength = 60) {
    const normalized = value.trim().replace(/\s+/g, " ").slice(0, maxLength)
    return normalized || null
}

/** `parent` names the record the page sits under when its address holds only an id (lib/workspace-breadcrumb.ts). */
export type WorkspaceTabRecordTitle = { url: string; title: string; parent?: string }

export function workspaceTabRecordTitleForUrl(value: string, workspaceSlug: string, name: string) {
    const title = name.trim().replace(/\s+/g, " ").slice(0, 160)
    if (!title) return ""
    if (workspaceTabIsCommunications(value, workspaceSlug, "http://localhost")) return `Chat · ${title}`
    // A campaign, its sources, leads and text flows, an SOP and a SignalHouse number name themselves in the top bar,
    // without becoming record-detail routes (which would change how the shell opens their links).
    const path = new URL(value, "http://localhost").pathname
    const titledRecord = path.toLowerCase().startsWith(`/${workspaceSlug.toLowerCase()}/`)
        && /^\/(campaigns\/[0-9a-f-]{36}(\/(sources|leads|flows)\/[0-9a-f-]{36})?|sops\/[0-9a-f-]{36}|settings\/signalhouse\/numbers\/[0-9a-f-]{36})\/?$/i.test(path.slice(workspaceSlug.length + 1))
    if (!titledRecord && !workspaceRouteIsRecordDetail(value, workspaceSlug, "http://localhost")) return ""
    const category = workspaceTabTitleForUrl(value, workspaceSlug)
    const context = category === "Onboarding Detail" ? "Onboarding"
        : category === "Fulfilment Detail" ? "Fulfilment"
        : category === "Appointment Setting Detail" ? "Appointment Setting" : ""
    return context ? `${title} · ${context}` : title
}

function workspaceTabTitleIdentity(value: string) {
    const url = new URL(value, "http://localhost")
    if (!url.pathname.endsWith("/communications")) return url.pathname
    const team = url.searchParams.get("mode") === "team"
    const conversation = team
        ? url.searchParams.get("nativeConversation") || url.searchParams.get("dm") || ""
        : url.searchParams.get("conversation") || ""
    return JSON.stringify([url.pathname, team ? "team" : "clients", conversation])
}

/** The record a tab's page sits under, as the page named it, while the page it named is still the one shown. */
export function workspaceTabRecordParent(tab: { url: string; recordTitle?: WorkspaceTabRecordTitle }) {
    return tab.recordTitle?.parent && workspaceTabTitleIdentity(tab.recordTitle.url) === workspaceTabTitleIdentity(tab.url) ? tab.recordTitle.parent : null
}

export function workspaceTabDisplayTitle(tab: { title: string; customTitle?: string; url: string; recordTitle?: WorkspaceTabRecordTitle }) {
    if (tab.customTitle) return tab.customTitle
    if (tab.recordTitle?.title && workspaceTabTitleIdentity(tab.recordTitle.url) === workspaceTabTitleIdentity(tab.url)) {
        return tab.recordTitle.title
    }
    return tab.title
}

/**
 * Today layout: which open destination to drop when the open-item limit is reached. Pass every mounted (resident) and
 * active destination as protected. An unmounted destination has no live owner, and it passed its departure check when it
 * left residency, so dropping it cannot lose an unsaved draft. Never-activated destinations go first (oldest strip
 * position first), then the least recently activated. Returns null when every destination is protected.
 */
export function workspaceTabToEvict(tabIds: string[], recency: string[], protectedIds: Iterable<string>) {
    const keep = new Set(protectedIds)
    const rank = (id: string) => { const index = recency.indexOf(id); return index < 0 ? Number.POSITIVE_INFINITY : index }
    let evict: string | null = null
    for (const id of tabIds) if (!keep.has(id) && (evict === null || rank(id) > rank(evict))) evict = id
    return evict
}

/**
 * Identity of the one chat frame the Today layout can dock beside the active destination (client column or Comms
 * drawer). It is never a member of the open-destination list, so the shell's tab receiver ignores its messages.
 */
export const WORKSPACE_DOCKED_CHAT_TAB_ID = "docked-chat"
