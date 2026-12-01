import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { inboundLeadFor, sameSmsOwner } from "../lib/signalhouse/model.ts"

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")
const summit = "11111111-1111-4111-8111-111111111111"
const northgate = "22222222-2222-4222-8222-222222222222"

test("a number's business is the workspace itself or one client, and only the same business matches", () => {
    assert.equal(sameSmsOwner(null, null), true)
    assert.equal(sameSmsOwner(undefined, null), true, "a registration with no client is the workspace's own")
    assert.equal(sameSmsOwner(summit, summit), true)
    assert.equal(sameSmsOwner(summit, null), false)
    assert.equal(sameSmsOwner(null, summit), false)
    assert.equal(sameSmsOwner(summit, northgate), false)
})

test("an inbound text belongs to the lead of the business that owns the number, never another business's lead", () => {
    const own = { id: "own", client_relationship_id: null }
    const forSummit = { id: "summit", client_relationship_id: summit }
    const forNorthgate = { id: "northgate", client_relationship_id: northgate }
    assert.equal(inboundLeadFor([forSummit, own, forNorthgate], null)?.id, "own")
    assert.equal(inboundLeadFor([own, forNorthgate, forSummit], summit)?.id, "summit")
    assert.equal(inboundLeadFor([own, forSummit], northgate), null, "Northgate has no such lead: the text stays unmatched")
    assert.equal(inboundLeadFor([forSummit], null), null, "a client's lead never receives the workspace's own replies")
    assert.equal(inboundLeadFor([], summit), null)
})

test("texts go out and come in within one business", () => {
    const texts = source("lib/campaigns/lead-texts.ts")
    // Sending: the owner check comes before anything is stored or handed to SignalHouse.
    const guard = texts.indexOf("if (!sameSmsOwner(number.owner, lead.client_relationship_id)) return failed(\"cannot_send\"")
    assert.ok(guard > 0)
    assert.ok(guard < texts.indexOf("const conversationId = await ensureLeadConversation(input.workspaceId, lead.id, input.userId)"))
    // Inbound: an unknown number matches nobody, and the lead is looked up within the number's business.
    const inbound = texts.slice(texts.indexOf("export async function recordInboundLeadText"), texts.indexOf("export async function applyLeadTextStatus"))
    assert.match(inbound, /if \(!number\) return null/)
    assert.match(inbound, /owner \? base\.eq\("client_relationship_id", owner\) : base\.is\("client_relationship_id", null\)/)
    assert.match(inbound, /inboundLeadFor\(/)
    assert.doesNotMatch(inbound, /leads\.data\?\.\[0\]/, "no fallback to the most recent lead in the workspace")
    // Who is alerted, and how, is untouched: the same conversation participants and the same notifier.
    assert.match(inbound, /await notifyLeadText\(\{ workspaceId, conversationId, messageId: stored!\.id as string, leadName:/)
})

test("a campaign is offered, and accepts, only its own business's numbers", () => {
    const server = source("lib/signalhouse/server.ts")
    assert.match(server, /export async function loadUsableSmsNumbers\(workspaceId: string, owner\?: SmsOwner\)/)
    assert.match(server, /if \(!sameSmsOwner\(numberOwner, campaign\.client_relationship_id as string \| null\)\) return \{ ok: false as const/)
    assert.match(server, /export async function setRegistrationOwner\(/)
    for (const page of ["app/[workspaceSlug]/campaigns/[campaignId]/page.tsx", "app/[workspaceSlug]/campaigns/[campaignId]/sources/[sourceId]/page.tsx"]) {
        assert.match(source(page), /numbers\.filter\(number => sameSmsOwner\(number\.owner, (loaded\.)?campaign\.client_relationship_id\)\)/)
        // The numbers are still read alongside the campaign, not after it.
        assert.match(source(page), /Promise\.all\(\[[^\]]*loadUsableSmsNumbers\(workspace\.id\)/s)
    }
})

test("the ownership migration replaces the lead's uniqueness one for one and keeps the phone lookup indexed", () => {
    const sql = source("supabase/migrations/20261201010000_campaign_client_ownership.sql")
    assert.match(sql, /create unique index campaign_leads_owner_phone on public\.campaign_leads\(workspace_id,phone_e164,\(coalesce\(client_relationship_id,'00000000-0000-0000-0000-000000000000'::uuid\)\)\);/)
    assert.match(sql, /alter table public\.campaign_leads drop constraint campaign_leads_workspace_id_phone_e164_key;/)
    assert.match(sql, /on conflict\(workspace_id,phone_e164,\(coalesce\(client_relationship_id,'00000000-0000-0000-0000-000000000000'::uuid\)\)\) do update set/)
    assert.doesNotMatch(sql, /drop table|drop column|delete from|truncate/i)
})
