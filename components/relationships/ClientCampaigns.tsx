"use client"

import Link from "@/components/workspace/WorkspaceLink"
import { SectionHeading } from "@/components/detail"
import { List, ListItem, ListRow } from "@/components/list/List"
import { LoadingPulse } from "@/components/panel/PanelLoading"
import { Status } from "@/components/ui"
import { createSectionRead } from "@/lib/client-section-read"
import { useClientSection } from "./useClientSection"

type Campaigns = {
    userId: string; relationshipId: string
    campaigns: { id: string; name: string; status: string; notBooked: number }[]
    texting: { numbers: number; ready: number }
}
type Target = { workspaceSlug: string; relationshipId: string; userId: string }

const campaignsRead = createSectionRead<Campaigns>((_response, body) => (body as { error?: string } | null)?.error ?? "Campaigns could not be loaded.")
const keyOf = ({ workspaceSlug, relationshipId, userId }: Target) => `${userId}:${workspaceSlug}:${relationshipId}`
const urlOf = ({ workspaceSlug, relationshipId }: Target) => `/api/workspaces/${encodeURIComponent(workspaceSlug)}/relationships/${encodeURIComponent(relationshipId)}/campaigns`

const statusTone = { live: "green", paused: "yellow", draft: "grey" } as const
const statusLabel = { live: "Live", paused: "Paused", draft: "Draft" } as const
const quietAction = "text-[13px] text-neutral-400 outline-none hover:text-neutral-100 focus-visible:underline"

/** Started when the person points at the Campaigns tab, so the section is usually there by the time it opens. */
export function warmClientCampaigns(target: Target) { void campaignsRead.read(keyOf(target), urlOf(target), target.userId) }

/**
 * The Campaigns section of a client's page (docs/client-campaigns.md): the campaigns run for this client as one-line
 * rows, a quiet action for a new one, and one grey line on whether the client can be texted. One read the first time
 * the section is opened; it stays mounted afterwards.
 */
export function ClientCampaigns({ clientName, ...target }: Target & { clientName: string }) {
    const { data, error, reload } = useClientSection(campaignsRead, keyOf(target), urlOf(target), target.userId, true)
    // A different account's answer is never shown.
    const current = data && data.userId === target.userId && data.relationshipId === target.relationshipId ? data : null
    const base = `/${encodeURIComponent(target.workspaceSlug)}`
    const heading = <SectionHeading count={current ? current.campaigns.length : undefined}
        action={<Link href={`${base}/campaigns/new?client=${encodeURIComponent(target.relationshipId)}`} prefetch={false} className={quietAction}>New campaign</Link>}>Campaigns</SectionHeading>
    if (!current) return <section aria-label="Campaigns" aria-busy={!error}>
        {heading}
        {error ? <p role="alert" className="py-2 text-sm text-red-200">{error} <button type="button" className="min-h-11 underline" onClick={reload}>Retry</button></p>
            : <div className="-mx-2 divide-y divide-card-border border-y border-card-border">{[36, 28].map(width => <div key={width} aria-hidden="true" className="flex min-h-10 items-center px-2"><LoadingPulse className="h-4" style={{ width: `${width}%` }} /></div>)}</div>}
    </section>
    const { texting } = current
    return <section aria-label="Campaigns">
        {heading}
        {current.campaigns.length ? <List flush ariaLabel={`Campaigns for ${clientName}`}>
            {current.campaigns.map(campaign => {
                const key = campaign.status as keyof typeof statusTone
                return <ListItem key={campaign.id}><ListRow>
                    <Link href={`${base}/campaigns/${campaign.id}`} prefetch={false} className="min-w-0 flex-1 truncate text-sm font-medium text-neutral-100 outline-none hover:underline hover:decoration-neutral-600 hover:underline-offset-4 focus-visible:underline">{campaign.name}</Link>
                    <span className="shrink-0 tabular-nums text-neutral-500">{campaign.notBooked} not booked</span>
                    <Status label={statusLabel[key] ?? campaign.status} tone={statusTone[key] ?? "grey"} className="shrink-0 text-[13px]!" />
                </ListRow></ListItem>
            })}
        </List> : <p className="py-2 text-sm text-neutral-400">No campaigns for {clientName} yet.</p>}
        <p className="mt-3 text-xs leading-5 text-neutral-500">
            {texting.ready ? `Texts go out as ${clientName}, from ${texting.ready === 1 ? "1 number" : `${texting.ready} numbers`} registered to them.`
                : texting.numbers ? `${clientName}'s numbers are waiting on their 10DLC registration, so their leads cannot be texted yet.`
                : <>{clientName} cannot be texted yet: no 10DLC registration is assigned to them. Assign one in <Link href={`${base}/settings/signalhouse`} prefetch={false} className="text-neutral-300 hover:underline">SignalHouse settings</Link>.</>}
            {" "}Their leads, conversations and opt-outs are kept apart from yours.
        </p>
    </section>
}
