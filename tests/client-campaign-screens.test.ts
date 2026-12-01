import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
// @ts-expect-error Node's built-in TypeScript test runner requires the source extension.
import { campaignClientName } from "../lib/campaigns/model.ts"
// @ts-expect-error Node's built-in TypeScript test runner requires the source extension.
import { clientPageActiveTab, clientPageSection, clientPageTabs } from "../lib/client-page.ts"

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")
const client = "11111111-1111-4111-8111-111111111111"

test("a client is named by the business, else the person", () => {
    assert.equal(campaignClientName({ business_name: " Summit Garage Doors ", primary_person_name: "Rachel Kim" }), "Summit Garage Doors")
    assert.equal(campaignClientName({ business_name: "  ", primary_person_name: "Rachel Kim" }), "Rachel Kim")
    assert.equal(campaignClientName({ business_name: null, primary_person_name: null }), "Client")
})

test("the client page gets a Campaigns tab only for someone who has Campaigns, as a section of the page", () => {
    const allowed = ["relationships", "fulfilment", "onboarding", "client-connections"] as const
    assert.deepEqual(clientPageTabs("acme", client, allowed).map((tab: { key: string }) => tab.key), ["overview", "work", "onboarding", "connections", "files"])
    const withCampaigns = clientPageTabs("acme", client, allowed, true)
    assert.deepEqual(withCampaigns.map((tab: { key: string }) => tab.key), ["overview", "work", "onboarding", "connections", "campaigns", "files"])
    assert.equal(withCampaigns.find((tab: { key: string }) => tab.key === "campaigns")?.href, `/acme/relationships/${client}?tab=campaigns`)
    // Someone who cannot open the relationship page has no section to put it in.
    assert.equal(clientPageTabs("acme", client, ["fulfilment"], true).some((tab: { key: string }) => tab.key === "campaigns"), false)
    assert.equal(clientPageSection("campaigns"), "campaigns")
    assert.equal(clientPageActiveTab(`/acme/relationships/${client}?tab=campaigns`, "acme"), "campaigns")
})

test("the client's name rides on reads the pages already make", () => {
    const server = read("lib/campaigns/server.ts")
    assert.match(server, /CAMPAIGN_CLIENT_SELECT = "client:relationships!campaigns_client_relationship_id_fkey\(id, primary_person_name, business_name\)"/)
    assert.match(server, /select\(`id, name, status, created_at, sms_number_id, client_relationship_id, stage_set, \$\{CAMPAIGN_CLIENT_SELECT\}`\)/)
    const rail = read("app/api/workspaces/[workspaceSlug]/campaigns/rail/route.ts")
    assert.match(rail, /select\(`id, name, status, \$\{CAMPAIGN_CLIENT_SELECT\}`\)/)
    assert.equal((rail.match(/supabaseAdmin\.from\(/g) ?? []).length, 2, "the sidebar still makes two reads")
    // The campaign page asks for nothing new: the same six reads, started together.
    const page = read("app/[workspaceSlug]/campaigns/[campaignId]/page.tsx")
    assert.match(page, /const \[loaded, leadData, notBooked, numbers, flowItems, setters\] = await Promise\.all\(/)
    assert.doesNotMatch(page, /loadCampaignClients/)
})

test("who a campaign is for is chosen on creation and changed through the database's own rule", () => {
    const actions = read("app/[workspaceSlug]/campaigns/actions.ts")
    assert.match(actions, /campaignCommand\(workspaceSlug, "create", \{ name: trimmed, allowed_origins: \[\], with_source: false, client_relationship_id: clientId \?\? "" \}\)/)
    assert.match(actions, /campaignCommand\(workspaceSlug, "update_campaign", \{ campaign_id: campaignId, client_relationship_id: clientId \?\? "" \}\)/)
    // The choices are read on demand and behind the Campaigns check.
    assert.match(actions, /export async function campaignOwnerChoices\(workspaceSlug: string\) \{\n    const \{ workspace \} = await requireCampaigns\(workspaceSlug\)/)
    const owner = read("components/campaigns/CampaignOwner.tsx")
    assert.match(owner, /if \(choices\) return\n        try \{\n            const result = await campaignOwnerChoices\(workspaceSlug\)/)
})

test("the client page's Campaigns section reads once it is opened, for people who have Campaigns", () => {
    const route = read("app/api/workspaces/[workspaceSlug]/relationships/[relationshipId]/campaigns/route.ts")
    assert.match(route, /if \(!campaignsPilotEnabled\(user\.id\) \|\| \(role !== "owner" && role !== "admin"\)\) return Response\.json\(\{ error: "Campaigns are not available to you\." \}, \{ status: 403, headers \}\)/)
    assert.match(route, /await requireRelationshipAccess\(access, relationshipId\)/)
    assert.match(route, /\.eq\("workspace_id", workspace\.id\)\.eq\("client_relationship_id", relationshipId\)/)
    assert.doesNotMatch(route, /export async function (POST|PUT|PATCH|DELETE)/)
    const panel = read("components/workspace/NativeRelationshipsPanel.tsx")
    assert.match(panel, /may\("campaigns"\) && opened\.includes\("campaigns"\) \?/)
    assert.match(read("lib/workspace-native-relationships.ts"), /canCampaigns: admin && campaignsPilotEnabled\(user\.id\)/)
})

test("a registration's business is set behind the Campaigns check, and Comms only gains words", () => {
    const actions = read("app/[workspaceSlug]/settings/signalhouse/actions.ts")
    assert.match(actions, /export async function setRegistrationOwnerAction\(slug: string, registrationId: string, clientId: string \| null\) \{\n    return guarded\(slug, workspaceId => setRegistrationOwner\(workspaceId, registrationId, clientId\)\)/)
    const texts = read("lib/campaigns/lead-texts.ts")
    // The clients' names are read beside the sources, and only when a lead has a client.
    assert.match(texts, /clientIds\.length \? supabaseAdmin\.from\("relationships"\)\.select\("id, primary_person_name, business_name"\)\.eq\("workspace_id", workspaceId\)\.in\("id", clientIds\) : Promise\.resolve/)
    assert.match(read("lib/teams/server.ts"), /subtitle: \["SMS", lead\.client, lead\.tag, lead\.stageLabel\]\.filter\(Boolean\)\.join\(" · "\)/)
})
