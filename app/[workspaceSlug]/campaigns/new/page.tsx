import { PanelTabHeader } from "@/components/panel/PanelTabHeader"
import { WorkspaceTopBar } from "@/components/workspace/WorkspaceTopBar"
import { NewCampaignForm } from "@/components/campaigns/NewCampaignForm"
import { loadCampaignClients, requireCampaigns } from "@/lib/campaigns/server"
import { loadUsableSmsNumbers } from "@/lib/signalhouse/server"

export const dynamic = "force-dynamic"

export default async function NewCampaignPage({ params, searchParams }: { params: Promise<{ workspaceSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const [{ workspaceSlug }, query] = await Promise.all([params, searchParams])
    const { workspace, user } = await requireCampaigns(workspaceSlug)
    // Who it can be for, and who can text yet: the clients and the numbers, read together (two bounded reads).
    const [clients, numbers] = await Promise.all([loadCampaignClients(workspace.id), loadUsableSmsNumbers(workspace.id)])
    const ready = new Set(numbers.filter(number => number.canSend).map(number => number.owner ?? ""))
    const requested = typeof query.client === "string" ? query.client : null
    return <main className="min-h-screen bg-neutral-950 px-4 pb-10 pt-5 text-white sm:px-6">
        <WorkspaceTopBar userId={user.id} workspace={workspace} currentProduct="client-work" />
        <div className="mx-auto max-w-7xl">
            <PanelTabHeader title="New campaign" description="A campaign starts as a draft. Add its sources next: the landing pages your ads send people to." />
            <NewCampaignForm workspaceSlug={workspace.slug} initialClientId={requested}
                choices={{ own: { name: workspace.name, canText: ready.has("") }, clients: clients.map(client => ({ ...client, canText: ready.has(client.id) })) }} />
        </div>
    </main>
}
