import { notFound } from "next/navigation"
import Link from "@/components/workspace/WorkspaceLink"
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeading, TableRow } from "@/components/list/Table"
import { Status } from "@/components/ui"
import { SectionHeading } from "@/components/detail"
import { WorkspaceTopBar } from "@/components/workspace/WorkspaceTopBar"
import { SourceTag, leadName } from "@/components/campaigns/CampaignParts"
import { AddSourceButton } from "@/components/campaigns/AddSourceButton"
import { CampaignSections, type CampaignLeadView } from "@/components/campaigns/CampaignSections"
import { CampaignStatusButton } from "@/components/campaigns/CampaignStatusButton"
import { campaignSourceStatusLabels, campaignStageSetSummary, formatAppointment, formatMoney, formatShortAppointment, isCampaignStageSet } from "@/lib/campaigns/model"
import { CAMPAIGN_LEAD_LIMIT, loadCampaign, loadCampaignLeads, loadNotBookedCount, requireCampaigns, type CampaignBookingRow, type CampaignLeadRow, type CampaignSourceRow } from "@/lib/campaigns/server"
import { formatRelativeTime } from "@/lib/ui/relative-time"
import { TextingNumberField } from "@/components/campaigns/TextingNumberField"
import { loadUsableSmsNumbers } from "@/lib/signalhouse/server"
import { sameSmsOwner, smsNumberName } from "@/lib/signalhouse/model"
import { FlowsTab } from "@/components/campaigns/FlowsTab"
import { CampaignOwnerChange, CampaignStageSetField } from "@/components/campaigns/CampaignOwner"
import { relationshipContextHref } from "@/lib/relationship-context"
import { loadCampaignFlowList, loadSetters } from "@/lib/campaigns/flows-server"

export const dynamic = "force-dynamic"

const sourceTone = { live: "green", testing: "yellow", off: "grey" } as const
const propertyRow = "grid min-h-9 grid-cols-[8rem_minmax(0,1fr)] items-baseline gap-2 py-1.5 text-sm"

function cardLine(lead: CampaignLeadRow, booking: CampaignBookingRow | undefined, source: CampaignSourceRow | undefined) {
    const zone = source?.time_zone ?? "America/Chicago"
    if (booking?.status === "booked") return formatShortAppointment(booking.starts_at, zone)
    if (booking?.status === "held") return `${formatShortAppointment(booking.starts_at, zone)} · held`
    return `${formatRelativeTime(lead.last_submitted_at)} ago`
}

export default async function CampaignPage({ params, searchParams }: { params: Promise<{ workspaceSlug: string; campaignId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const [{ workspaceSlug, campaignId }, query] = await Promise.all([params, searchParams])
    const { workspace, user } = await requireCampaigns(workspaceSlug)
    // The tabs and the source filter switch in place, without another read. Leads are read for the tabs that show
    // them: a page opened on Sources, Text flows or Settings reads them when Pipeline or Leads is first opened.
    const withLeads = query.tab !== "sources" && query.tab !== "flows" && query.tab !== "settings"
    // Text flows switch in place like the other tabs, so their list (two small indexed reads) loads with the page.
    const [loaded, leadData, notBooked, numbers, flowItems, setters] = await Promise.all([loadCampaign(workspace.id, campaignId), withLeads ? loadCampaignLeads(workspace.id, campaignId) : Promise.resolve(null), loadNotBookedCount(workspace.id, campaignId), loadUsableSmsNumbers(workspace.id), /^[0-9a-f-]{36}$/i.test(campaignId) ? loadCampaignFlowList(workspace.id, campaignId) : Promise.resolve([]), withLeads ? loadSetters(workspace.id) : Promise.resolve([])])
    if (!loaded) notFound()
    const { campaign, sources } = loaded
    const base = `/${workspace.slug}/campaigns/${campaign.id}`
    const sourceById = new Map(sources.map(source => [source.id, source]))
    // Who the campaign is for (docs/client-campaigns.md): the client it was made for, else the workspace itself. Its
    // numbers are the ones registered to that business, from the read the page already makes for Text flows.
    const client = campaign.client ? { name: campaign.client.name, href: relationshipContextHref("relationships", workspace.slug, campaign.client.id) } : null
    const ownerName = client?.name ?? workspace.name
    const ownNumbers = numbers.filter(number => sameSmsOwner(number.owner, campaign.client_relationship_id))
    const readyNumbers = ownNumbers.filter(number => number.canSend).length
    const setterFirst = new Map(setters.map(setter => [setter.id, setter.name.split(/\s+/)[0]]))
    const leads: CampaignLeadView[] | null = leadData ? leadData.leads.map(lead => {
        const source = lead.latest_source_id ? sourceById.get(lead.latest_source_id) : undefined
        const booking = leadData.bookings.get(lead.id)
        const open = booking && (booking.status === "booked" || booking.status === "held") ? booking : null
        return {
            id: lead.id, name: leadName(lead), company: lead.company, href: `${base}/leads/${lead.id}`, test: lead.is_test,
            tag: source ? { tag: source.tag, tone: source.tag_tone } : null, line: cardLine(lead, booking, source),
            sourceId: source?.id ?? null, stage: lead.stage, call: Boolean(lead.call_due_at), setter: lead.assigned_to ? setterFirst.get(lead.assigned_to) ?? null : null,
            appointment: open ? `${formatAppointment(open.starts_at, source?.time_zone ?? "America/Chicago")}${open.status === "held" ? " (held)" : ""}` : null,
            cameIn: `${formatRelativeTime(lead.last_submitted_at)} ago`,
        }
    }) : null
    const sourcesTable = <Table ariaLabel="Sources" className="max-sm:[&_thead]:hidden max-sm:[&_tbody]:border-t max-sm:[&_tbody]:border-card-border">
        <TableHead><TableHeading>Source</TableHeading><TableHeading className="max-sm:hidden">Tag</TableHeading><TableHeading className="max-md:hidden">After the form</TableHeading><TableHeading>Status</TableHeading></TableHead>
        <TableBody>
            {sources.length ? sources.map(source => <TableRow key={source.id}>
                <TableCell primary className="w-full max-w-0 max-sm:h-14 sm:w-[40%]">
                    <span className="flex min-w-0 flex-col sm:flex-row sm:items-center sm:gap-2.5">
                        <Link data-table-open href={`${base}/sources/${source.id}`} prefetch={false} className="min-w-0 truncate text-sm hover:underline sm:text-[13px]">{source.name}</Link>
                        <span className="min-w-0 truncate font-normal text-neutral-500 max-sm:hidden">{source.page_url ? source.page_url.replace(/^https:\/\//, "") : "No page address yet"}</span>
                        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs font-normal text-neutral-500 sm:hidden"><SourceTag source={source} /><span className="min-w-0 truncate">{source.page_url ? source.page_url.replace(/^https:\/\//, "") : "No page address yet"}</span></span>
                    </span>
                </TableCell>
                <TableCell className="max-sm:hidden"><SourceTag source={source} /></TableCell>
                <TableCell className="max-md:hidden">{!source.books ? "Collects leads" : source.pay_amount_cents !== null ? `Collects and books, ${formatMoney(source.pay_amount_cents)} to confirm` : "Collects and books"}</TableCell>
                <TableCell><Status label={campaignSourceStatusLabels[source.status]} tone={sourceTone[source.status]} /></TableCell>
            </TableRow>) : <TableEmpty columns={4}>No sources yet. Add the landing page your ads send people to.</TableEmpty>}
        </TableBody>
    </Table>

    return <main className="min-h-screen bg-neutral-950 px-4 pb-8 text-white sm:px-6">
        <WorkspaceTopBar userId={user.id} workspace={workspace} currentProduct="client-work" />
        <div className="mx-auto max-w-7xl">
            <CampaignSections workspaceSlug={workspace.slug} base={base} leads={leads} limit={leads && leads.length >= CAMPAIGN_LEAD_LIMIT ? CAMPAIGN_LEAD_LIMIT : null}
                header={{ name: campaign.name, status: campaign.status, client, stageSet: campaign.stage_set, notBooked, tags: sources.filter(source => source.status !== "off").map(source => ({ tag: source.tag, tone: source.tag_tone })) }}
                sources={sources.map(source => ({ id: source.id, tag: source.tag, tone: source.tag_tone }))}
                actions={<CampaignStatusButton workspaceSlug={workspace.slug} campaignId={campaign.id} status={campaign.status} />}
                sourceActions={<AddSourceButton workspaceSlug={workspace.slug} campaignId={campaign.id} />}
                sourcesTable={sourcesTable}
                flows={<FlowsTab workspaceSlug={workspace.slug} campaignId={campaign.id} base={base} items={flowItems} stageSet={campaign.stage_set}
                    sources={sources.map(source => ({ id: source.id, tag: source.tag, tone: source.tag_tone, books: source.books, pays: source.pay_amount_cents !== null }))}
                    numberField={<div className="grid gap-1.5 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-3">
                        <p className="pt-2 text-sm text-neutral-500">Texts from</p>
                        <div className="min-w-0">
                            <TextingNumberField workspaceSlug={workspace.slug} kind="campaign" targetId={campaign.id} value={campaign.sms_number_id ?? null} label="Number this campaign texts from"
                                options={ownNumbers.map(number => ({ id: number.id, name: smsNumberName(number), canSend: number.canSend }))} />
                            <p className="mt-1.5 text-xs leading-5 text-neutral-500">{sources.some(source => source.sms_number_id) ? `${sources.filter(source => source.sms_number_id).map(source => source.name).join(", ")} use${sources.filter(source => source.sms_number_id).length > 1 ? "" : "s"} its own number. ` : ""}A lead keeps the number that first texted them. <Link href={`/${workspace.slug}/settings/signalhouse`} className="text-neutral-300 hover:underline">Numbers</Link></p>
                        </div>
                    </div>} />}
                settings={<div className="flex max-w-2xl flex-col gap-8 pt-5"><section aria-label="Who it is for">
                    <SectionHeading>Who it is for</SectionHeading>
                    <div className={propertyRow}><span className="text-neutral-500">For</span><span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-neutral-200">
                        {client ? <Link href={client.href} prefetch={false} className="min-w-0 truncate hover:underline">{client.name}</Link> : <span className="min-w-0 truncate">{workspace.name}</span>}
                        <CampaignOwnerChange workspaceSlug={workspace.slug} campaignId={campaign.id} clientId={campaign.client_relationship_id ?? null} />
                    </span></div>
                    <div className={propertyRow}><span className="text-neutral-500">Texts go out as</span><span className="min-w-0 truncate text-neutral-200">{ownerName}</span></div>
                    <div className={propertyRow}><span className="text-neutral-500">Texting</span>{readyNumbers ? <Status label={readyNumbers === 1 ? "Ready, 1 number" : `Ready, ${readyNumbers} numbers`} tone="green" />
                        : ownNumbers.length ? <Status label="Waiting on the 10DLC registration" tone="yellow" /> : <Status label="No number yet" tone="grey" />}</div>
                    <p className="mt-2 text-xs leading-5 text-neutral-500">
                        {client ? `These are ${client.name}'s customers. Their leads, conversations and opt-outs are kept apart from yours and from other clients'.` : "These are your own leads."}{" "}
                        {readyNumbers ? "Pick the number on the Text flows tab." : client ? <>Numbers come from the 10DLC registration assigned to {client.name} in <Link href={`/${workspace.slug}/settings/signalhouse`} className="text-neutral-300 hover:underline">SignalHouse settings</Link>.</> : <>Add a number in <Link href={`/${workspace.slug}/settings/signalhouse`} className="text-neutral-300 hover:underline">SignalHouse settings</Link>.</>}
                    </p>
                </section>
                <section aria-label="Stage names">
                    <SectionHeading>Stage names</SectionHeading>
                    <div className={propertyRow}><span className="text-neutral-500">Stages read as</span><CampaignStageSetField workspaceSlug={workspace.slug} campaignId={campaign.id} value={campaign.stage_set ?? "sales"} /></div>
                    <p className="mt-2 text-xs leading-5 text-neutral-500">{campaignStageSetSummary(isCampaignStageSet(campaign.stage_set) ? campaign.stage_set : "sales")}, with Paid, not booked, No-show and Lost unchanged. Only the words change: the stages, and what moves a lead between them, are the same for every campaign.</p>
                </section></div>} />
        </div>
    </main>
}
