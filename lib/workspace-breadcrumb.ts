/**
 * Today layout: the parts of the breadcrumb above the page itself, read from its address. Each part is a page that
 * exists, named the way the sidebar or that page names it, so `Settings / SignalHouse / +1 (817) 969-0523` leads back
 * up one level at a time. `destination` is the sidebar destination the part belongs to (the shell decides whether the
 * person may open it); `root` marks the destination's own first page, which is opened the way the sidebar opens it.
 *
 * Only an address segment with a fixed meaning gets a part. A record above the page (the campaign a text flow sits
 * in) is named by the page with `data-workspace-record-parent`, since the address holds only its id; without that
 * name it reads as its kind ("Campaign"). A client's pages and records keep the client breadcrumb (`Clients / client`).
 */
export type WorkspaceBreadcrumbPart = { label: string; href: string; destination: string; root?: boolean }

const id = /^[0-9a-f-]{36}$/i
const librarySections: Record<string, string> = { "work-items": "Work Items", assets: "Assets", notes: "Notes", sops: "SOPs" }
const adminSections: Record<string, string> = { activity: "Activity", okrs: "OKRs" }
const campaignSections: Record<string, string> = { flows: "?tab=flows", sources: "?tab=sources", leads: "" }

export function workspaceBreadcrumbParents(value: string, workspaceSlug: string, parentTitle?: string | null): WorkspaceBreadcrumbPart[] {
    let path: string
    try { path = new URL(value, "http://localhost").pathname.replace(/\/$/, "") } catch { return [] }
    const base = `/${workspaceSlug}`
    if (!path.toLowerCase().startsWith(`${base.toLowerCase()}/`)) return []
    const segments = path.slice(base.length + 1).split("/").filter(Boolean)
    const [first, second, third, fourth] = segments
    const at = (...parts: string[]) => `${base}/${parts.join("/")}`

    if (first === "settings" && second === "signalhouse") {
        const settings = { label: "Settings", href: at("settings"), destination: "settings", root: true }
        if (segments.length === 2) return [settings]
        if (third === "numbers" && fourth && segments.length === 4) return [settings, { label: "SignalHouse", href: at("settings", "signalhouse"), destination: "settings" }]
        return []
    }
    // Admin is reached from Settings, and the sidebar marks Settings while it is open.
    if (first === "admin") {
        const parents: WorkspaceBreadcrumbPart[] = [{ label: "Settings", href: at("settings"), destination: "settings", root: true }]
        if (second) parents.push({ label: "Admin", href: at("admin"), destination: "settings" })
        if (second && third && adminSections[second] && segments.length === 3) parents.push({ label: adminSections[second], href: at("admin", second), destination: "settings" })
        return segments.length <= 3 ? parents : []
    }
    // Library's first page is Work Items; its other sections are pages of their own.
    if (first && librarySections[first]) {
        const library = { label: "Library", href: at("work-items"), destination: "library", root: true }
        if (segments.length === 1) return [library]
        if (segments.length === 2) return [library, { label: librarySections[first], href: at(first), destination: "library" }]
        return []
    }
    if (first === "campaigns" && second) {
        const campaigns = { label: "Campaigns", href: at("campaigns"), destination: "campaigns", root: true }
        if (segments.length === 2) return [campaigns]
        if (segments.length === 4 && id.test(second) && third && third in campaignSections) {
            return [campaigns, { label: parentTitle?.trim() || "Campaign", href: `${at("campaigns", second)}${campaignSections[third]}`, destination: "campaigns" }]
        }
        return []
    }
    if (first === "staff" && segments.length === 2) return [{ label: "Staff", href: at("staff"), destination: "staff", root: true }]
    if (first === "queue" && segments.length === 2) return [{ label: "Today", href: at("queue"), destination: "queue", root: true }]
    return []
}
