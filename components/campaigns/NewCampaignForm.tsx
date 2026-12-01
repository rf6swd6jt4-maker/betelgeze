"use client"

import { useState } from "react"
import { useRouter } from "@/components/workspace/WorkspaceNavigation"
import { Button } from "@/components/ui"
import { runWorkspaceMutation } from "@/lib/workspace-mutations"
import { createCampaign } from "@/app/[workspaceSlug]/campaigns/actions"
import { CampaignOwnerField, type CampaignOwnerChoices } from "@/components/campaigns/CampaignOwner"

/**
 * The campaign's name and who it is for (the workspace itself or one of its clients), then Create. It opens on
 * Sources, where its first landing page is added.
 */
export function NewCampaignForm({ workspaceSlug, choices, initialClientId = null }: { workspaceSlug: string; choices: CampaignOwnerChoices; initialClientId?: string | null }) {
    const router = useRouter()
    const [name, setName] = useState("")
    const [clientId, setClientId] = useState<string | null>(initialClientId && choices.clients.some(client => client.id === initialClientId) ? initialClientId : null)
    const [pending, setPending] = useState(false)
    const [error, setError] = useState<string | null>(null)
    return <form className="mt-6 max-w-xl" onSubmit={async event => {
        event.preventDefault()
        if (pending || !name.trim()) return
        setPending(true); setError(null)
        try {
            const result = await runWorkspaceMutation(() => createCampaign(workspaceSlug, name, clientId))
            if (!result.ok) { setError(result.error); setPending(false); return }
            router.push(`/${workspaceSlug}/campaigns/${String(result.data.id)}?tab=sources`)
        } catch {
            setError("Could not create the campaign. Please retry.")
            setPending(false)
        }
    }}>
        <label htmlFor="campaign-name" className="text-sm text-neutral-400">Name</label>
        <input id="campaign-name" value={name} onChange={event => setName(event.target.value)} maxLength={120} autoFocus placeholder={clientId ? "Repairs and installs" : "Roofing Clients"}
            className="mt-1.5 h-11 w-full rounded-md border border-[var(--color-border-default)] bg-transparent px-3 text-base text-neutral-100 outline-none placeholder:text-neutral-600 focus:border-[var(--color-border-strong)] sm:h-8 sm:text-sm" />
        <p className="mt-1.5 text-xs text-neutral-500">What the campaign is after, so its leads are easy to tell apart.</p>
        <p className="mt-5 text-sm text-neutral-400">For</p>
        <div className="mt-1.5"><CampaignOwnerField workspaceSlug={workspaceSlug} choices={choices} value={clientId} onChange={setClientId} disabled={pending} /></div>
        {error ? <p role="alert" className="mt-3 text-sm text-red-300">{error}</p> : null}
        <div className="mt-5 flex items-center gap-2">
            <Button type="submit" disabled={pending || !name.trim()}>{pending ? "Creating…" : "Create campaign"}</Button>
            <Button type="button" variant="ghost" disabled={pending} onClick={() => router.back()}>Cancel</Button>
        </div>
    </form>
}
