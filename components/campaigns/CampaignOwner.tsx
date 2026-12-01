"use client"

import { useState, useTransition } from "react"
import Link from "@/components/workspace/WorkspaceLink"
import { useRouter } from "@/components/workspace/WorkspaceNavigation"
import { Button, CenteredDialog, Selector } from "@/components/ui"
import { runWorkspaceMutation } from "@/lib/workspace-mutations"
import { campaignOwnerChoices, setCampaignOwner, setCampaignStageSet } from "@/app/[workspaceSlug]/campaigns/actions"
import { CAMPAIGN_STAGE_SETS, campaignStageSetNames, campaignStageSetSummary, isCampaignStageSet } from "@/lib/campaigns/model"

/** Who a campaign can be for: the workspace itself, or one of its clients. `canText` is a number on an active registration made for that business. */
export type CampaignOwnerChoices = { own: { name: string; canText: boolean }; clients: { id: string; name: string; person: string | null; canText: boolean }[] }

const OWN = "__own"

/** One sentence on what choosing this business means for texting, shown under the choice. */
function OwnerNote({ workspaceSlug, choices, clientId }: { workspaceSlug: string; choices: CampaignOwnerChoices; clientId: string | null }) {
    const client = clientId ? choices.clients.find(entry => entry.id === clientId) : null
    const settings = <Link href={`/${workspaceSlug}/settings/signalhouse`} className="text-neutral-300 underline-offset-2 hover:underline">SignalHouse settings</Link>
    if (!client) return <p className="mt-1.5 text-xs leading-5 text-neutral-500">{choices.own.canText ? `Your own leads. Texts go out as ${choices.own.name}, from your numbers.` : <>Your own leads. {choices.own.name} has no number ready to text yet; add one in {settings}.</>}</p>
    return <p className="mt-1.5 text-xs leading-5 text-neutral-500">
        {client.name}&apos;s customers. Their leads, conversations and opt-outs are kept apart from yours.{" "}
        {client.canText ? `Texts go out as ${client.name}, from the numbers registered to them.` : <>They cannot be texted yet: no number is registered to {client.name}. Leads still come in. Assign a 10DLC registration to them in {settings}.</>}
    </p>
}

/** The choice itself: the workspace first, then its clients (searchable from seven). */
export function CampaignOwnerField({ workspaceSlug, choices, value, onChange, disabled = false }: {
    workspaceSlug: string; choices: CampaignOwnerChoices; value: string | null; onChange: (clientId: string | null) => void; disabled?: boolean
}) {
    return <div className="min-w-0">
        <div className="w-full max-w-sm">
            <Selector appearance="input" ariaLabel="Who the campaign is for" disabled={disabled} value={value ?? OWN} onChange={next => onChange(next === OWN ? null : next)}
                options={[
                    { value: OWN, label: choices.own.name, description: "Your own leads" },
                    ...choices.clients.map(client => ({ value: client.id, label: client.name, description: client.person ?? undefined, searchText: `${client.name} ${client.person ?? ""}` })),
                ]} />
        </div>
        <OwnerNote workspaceSlug={workspaceSlug} choices={choices} clientId={value} />
    </div>
}

/**
 * Campaign settings: change who the campaign is for. The choices are read when Change is pressed, so the campaign's
 * page reads nothing for them. The database allows the change only while the campaign has no leads.
 */
export function CampaignOwnerChange({ workspaceSlug, campaignId, clientId }: { workspaceSlug: string; campaignId: string; clientId: string | null }) {
    const router = useRouter()
    const [open, setOpen] = useState(false)
    const [choices, setChoices] = useState<CampaignOwnerChoices | null>(null)
    const [value, setValue] = useState<string | null>(clientId)
    const [sending, setSending] = useState(false)
    const [refreshing, startRefresh] = useTransition()
    const [error, setError] = useState<string | null>(null)
    const pending = sending || refreshing

    async function show() {
        setOpen(true); setValue(clientId); setError(null)
        if (choices) return
        try {
            const result = await campaignOwnerChoices(workspaceSlug)
            if (result.ok) setChoices({ own: result.own, clients: result.clients })
            else setError(result.error)
        } catch { setError("Could not load clients. Please retry.") }
    }
    async function save() {
        setSending(true); setError(null)
        try {
            const result = await runWorkspaceMutation(() => setCampaignOwner(workspaceSlug, campaignId, value))
            if (!result.ok) setError(result.error)
            else { setOpen(false); startRefresh(() => router.refresh()) }
        } catch { setError("Could not save. Please retry.") } finally { setSending(false) }
    }

    return <>
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => void show()}>Change</Button>
        {open ? <CenteredDialog title="Who is this campaign for?" busy={pending} onClose={() => setOpen(false)} footer={<div className="flex flex-col gap-2 sm:flex-row">
            <Button size="sm" disabled={pending || !choices || value === clientId} onClick={() => void save()}>{pending ? "Saving…" : "Save"}</Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
        </div>}>
            {choices ? <CampaignOwnerField workspaceSlug={workspaceSlug} choices={choices} value={value} onChange={setValue} disabled={pending} />
                : error ? null : <p role="status" className="text-sm text-neutral-400">Loading clients…</p>}
            <p className="mt-3 text-sm text-neutral-400">This can change only while the campaign has no leads. Its texting number is cleared, because numbers belong to one business.</p>
            {error ? <p role="alert" className="mt-3 text-sm text-red-300">{error}</p> : null}
        </CenteredDialog> : null}
    </>
}

/** Campaign settings: the words its stages go by. Saved at once; the pipeline, leads and flows follow. */
export function CampaignStageSetField({ workspaceSlug, campaignId, value }: { workspaceSlug: string; campaignId: string; value: string }) {
    const router = useRouter()
    const [sending, setSending] = useState(false)
    const [refreshing, startRefresh] = useTransition()
    const [error, setError] = useState<string | null>(null)
    const pending = sending || refreshing
    async function choose(next: string) {
        if (next === value) return
        setSending(true); setError(null)
        try {
            const result = await runWorkspaceMutation(() => setCampaignStageSet(workspaceSlug, campaignId, next))
            if (!result.ok) setError(result.error)
            else startRefresh(() => router.refresh())
        } catch { setError("Could not save. Please retry.") } finally { setSending(false) }
    }
    return <div className="flex min-w-0 flex-col gap-1">
        <Selector ariaLabel="Stage names" disabled={pending} value={isCampaignStageSet(value) ? value : "sales"} onChange={next => void choose(next)}
            options={CAMPAIGN_STAGE_SETS.map(set => ({ value: set, label: campaignStageSetNames[set], description: campaignStageSetSummary(set) }))} />
        {error ? <p role="alert" className="text-xs text-red-300">{error}</p> : null}
    </div>
}
