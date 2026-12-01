import { campaignsPilotEnabled } from "@/lib/campaigns/pilot"
import { loadUsableSmsNumbers } from "@/lib/signalhouse/server"
import { supabaseAdmin } from "@/lib/supabase/admin"
import { requireRelationshipAccess, requireWorkspacePanel } from "@/lib/workspace-access"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const headers = { "Cache-Control": "private, no-store" }

/**
 * The Campaigns section of one client's page (docs/client-campaigns.md): the campaigns run for this client, how many
 * of each one's leads are not booked yet, and whether the client can be texted (numbers on a 10DLC registration made
 * for them). Read-only, for owners and admins who have Campaigns, behind the relationship access check. It is read
 * the first time the section is opened, never with the page. Nothing here calls a provider.
 */
export async function GET(request: Request, context: { params: Promise<{ workspaceSlug: string; relationshipId: string }> }) {
    const { workspaceSlug, relationshipId } = await context.params
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(relationshipId)) return Response.json({ error: "Invalid client." }, { status: 400, headers })
    const { workspace, user, role, access } = await requireWorkspacePanel(workspaceSlug, "relationships")
    if (request.headers.get("x-workspace-user") !== user.id) return Response.json({ error: "Your account changed. Reload the page." }, { status: 409, headers })
    if (!campaignsPilotEnabled(user.id) || (role !== "owner" && role !== "admin")) return Response.json({ error: "Campaigns are not available to you." }, { status: 403, headers })
    await requireRelationshipAccess(access, relationshipId)
    try {
        const [campaignRows, numbers] = await Promise.all([
            supabaseAdmin.from("campaigns").select("id, name, status").eq("workspace_id", workspace.id).eq("client_relationship_id", relationshipId).neq("status", "archived").order("created_at").limit(50),
            loadUsableSmsNumbers(workspace.id, relationshipId),
        ])
        if (campaignRows.error) throw new Error("campaigns")
        const campaigns = (campaignRows.data ?? []) as Array<{ id: string; name: string; status: string }>
        const counts = new Map<string, number>()
        if (campaigns.length) {
            const { data: open, error } = await supabaseAdmin.from("campaign_leads").select("latest_campaign_id")
                .eq("workspace_id", workspace.id).in("latest_campaign_id", campaigns.map(campaign => campaign.id)).in("stage", ["not_booked", "paid_not_booked"]).limit(2000)
            if (error) throw new Error("leads")
            for (const row of (open ?? []) as Array<{ latest_campaign_id: string }>) counts.set(row.latest_campaign_id, (counts.get(row.latest_campaign_id) ?? 0) + 1)
        }
        return Response.json({
            userId: user.id, relationshipId,
            campaigns: campaigns.map(campaign => ({ id: campaign.id, name: campaign.name, status: campaign.status, notBooked: counts.get(campaign.id) ?? 0 })),
            texting: { numbers: numbers.length, ready: numbers.filter(number => number.canSend).length },
        }, { headers })
    } catch {
        return Response.json({ error: "Campaigns could not be loaded." }, { status: 503, headers })
    }
}
