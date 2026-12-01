// Client on a campaign against the REAL combined schema (every committed migration replayed in memory,
// docs/client-campaigns.md): who a campaign and a lead belong to, one lead per phone per business, the lookup an
// inbound text uses, and what a client's campaign may not do. No credentials, no Supabase connection, nothing sent.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { replayFullSchema } from './assignment-full-schema/replay.mjs'

const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const ws = id(1), owner = id(2), otherWs = id(3), own = id(10)
const summit = id(30), northgate = id(31), archived = id(32), foreign = id(33)
const ownSource = id(20)
const phone = '+15125550144'
const { db } = await replayFullSchema()
const q = async (sql, args = []) => (await db.query(sql, args)).rows
let checks = 0
const pass = label => { checks++; console.log(`PASS ${checks}: ${label}`) }
const admin = async (action, input) => (await q('select campaign_admin($1,$2) v', [action, { workspace_id: ws, actor_id: owner, ...input }]))[0].v
const intake = async (key, phoneNumber = phone, first = 'Carla') => (await q('select campaign_intake($1,$2) v', [key, {
    submission_id: randomUUID(), phone_e164: phoneNumber, first_name: first, answers: [{ id: 'need', question: 'What do you need?', answer: 'A repair' }], attribution: {},
    ip_hmac: 'a'.repeat(64), consent_sha256: 'b'.repeat(64), offer: 'offer', consent_text: 'I agree to receive text messages about my request.',
}]))[0].v
const leadsOf = async number => q('select id,client_relationship_id owner,latest_campaign_id campaign,submission_count n,sms_consent consent,reference from campaign_leads where workspace_id=$1 and phone_e164=$2 order by created_at', [ws, number])
// The lookup recordInboundLeadText runs (lib/campaigns/lead-texts.ts): this business's lead with that phone, and no other.
const inbound = async (number, business) => q(`select id from campaign_leads where workspace_id=$1 and phone_e164=$2 and ${business ? 'client_relationship_id=$3' : 'client_relationship_id is null'} order by last_submitted_at desc limit 2`, business ? [ws, number, business] : [ws, number])

try {
    await db.exec('set session_replication_role = replica')
    await q("insert into auth.users(id,email,raw_user_meta_data) values($1,'owner@example.invalid',jsonb_build_object('username','owner'))", [owner])
    await q("insert into workspaces(id,name,slug) values($1,'Synthetic agency','synthetic'),($2,'Elsewhere','elsewhere')", [ws, otherWs])
    await q("insert into workspace_memberships(workspace_id,user_id,role) values($1,$2,'owner')", [ws, owner])
    await q(`insert into relationships(id,workspace_id,primary_person_name,business_name,status) values
        ($1,$5,'Rachel Kim','Summit Garage Doors','active'),($2,$5,'Amy Lin','Northgate Dental','active'),($3,$5,'Gone Client','Archived Co','archived'),($4,$6,'Other','Foreign Co','active')`,
        [summit, northgate, archived, foreign, ws, otherWs])
    // A campaign made before this change: the workspace's own, with one live source.
    await q("insert into campaigns(id,workspace_id,name,status,intake_key) values($1,$2,'Garage Door Clients','live',$3)", [own, ws, 'k'.repeat(32)])
    await q("insert into campaign_sources(id,workspace_id,campaign_id,name,tag,intake_key,status,books,booking_slug) values($1,$2,$3,'Teardown','Teardown',$4,'live',true,'teardown')", [ownSource, ws, own, 'a'.repeat(32)])
    await db.exec('set session_replication_role = origin')

    assert.deepEqual(await q('select client_relationship_id owner,stage_set from campaigns where id=$1', [own]), [{ owner: null, stage_set: 'sales' }])
    assert.equal((await intake('a'.repeat(32))).created, true)
    assert.equal((await intake('a'.repeat(32))).created, false)
    let rows = await leadsOf(phone)
    assert.equal(rows.length, 1); assert.equal(rows[0].owner, null); assert.equal(rows[0].n, 2)
    const ownLead = rows[0]
    pass('an existing campaign is the workspace\'s own, and a repeat form still updates its one lead')

    // Campaigns for clients: only a current client of this workspace.
    const forSummit = await admin('create', { name: 'Repairs and installs', client_relationship_id: summit, stage_set: 'home' })
    assert.equal(forSummit.client_relationship_id, summit); assert.equal(forSummit.stage_set, 'home')
    const forNorthgate = await admin('create', { name: 'New patients', client_relationship_id: northgate, stage_set: 'clinic' })
    await assert.rejects(admin('create', { name: 'Archived', client_relationship_id: archived }), /Client not found/)
    await assert.rejects(admin('create', { name: 'Foreign', client_relationship_id: foreign }), /Client not found/)
    await assert.rejects(admin('create', { name: 'Bad', client_relationship_id: 'not-a-client' }), /Client not found/)
    await assert.rejects(admin('create', { name: 'Bad set', stage_set: 'other' }), /Unknown stage names/)
    await assert.rejects(db.query('update campaigns set client_relationship_id=$2 where id=$1', [forSummit.id, foreign]), /Client not found/)
    pass('a campaign is created for the workspace or for one of its current clients, with its stage names')

    const summitSource = (await q('select id,intake_key from campaign_sources where campaign_id=$1', [forSummit.id]))[0]
    const northgateSource = (await q('select id,intake_key from campaign_sources where campaign_id=$1', [forNorthgate.id]))[0]
    await q("update campaign_sources set status='live',books=true,booking_slug='summit-estimate' where id=$1", [summitSource.id])
    await q("update campaign_sources set status='live' where id=$1", [northgateSource.id])

    // The same person asks Summit and Northgate: two more leads, and the workspace's own lead is untouched.
    assert.equal((await intake(summitSource.intake_key)).created, true)
    assert.equal((await intake(northgateSource.intake_key)).created, true)
    assert.equal((await intake(summitSource.intake_key)).created, false)
    rows = await leadsOf(phone)
    assert.deepEqual(rows.map(row => [row.owner, row.n]), [[null, 2], [summit, 2], [northgate, 1]])
    assert.equal(new Set(rows.map(row => row.reference)).size, 3)
    const summitLead = rows[1], northgateLead = rows[2]
    pass('one phone is one lead per business: a repeat form updates only that business\'s lead')

    assert.deepEqual((await inbound(phone, null)).map(row => row.id), [ownLead.id])
    assert.deepEqual((await inbound(phone, summit)).map(row => row.id), [summitLead.id])
    assert.deepEqual((await inbound(phone, northgate)).map(row => row.id), [northgateLead.id])
    await intake(summitSource.intake_key, '+15125550177', 'Paul')
    assert.deepEqual(await inbound('+15125550177', null), [], 'the workspace has no such lead: the text stays unmatched')
    assert.deepEqual(await inbound('+15125550177', northgate), [])
    pass('an inbound text finds the lead of the business that owns the number, never another business\'s')

    // Opting out of one business leaves the others.
    await q("update campaign_leads set sms_consent='opted_out' where id=$1", [northgateLead.id])
    assert.deepEqual((await leadsOf(phone)).map(row => row.consent), ['opted_in', 'opted_in', 'opted_out'])
    pass('STOP to one business does not opt the person out of another')

    // A lead stays with its business.
    await assert.rejects(db.query('update campaign_leads set client_relationship_id=$2 where id=$1', [summitLead.id, northgate]), /stays with the business/)
    await assert.rejects(db.query('update campaign_leads set client_relationship_id=null where id=$1', [summitLead.id]), /stays with the business/)
    await assert.rejects(db.query('update campaign_leads set latest_campaign_id=$2 where id=$1', [summitLead.id, forNorthgate.id]), /another business/)
    await assert.rejects(db.query('update campaign_leads set latest_campaign_id=$2 where id=$1', [ownLead.id, forSummit.id]), /another business/)
    const second = await admin('create', { name: 'Summit reviews', client_relationship_id: summit, with_source: false })
    await q('update campaign_leads set latest_campaign_id=$2 where id=$1', [summitLead.id, second.id])
    await q('update campaign_leads set latest_campaign_id=$2 where id=$1', [summitLead.id, forSummit.id])
    await assert.rejects(admin('move_source', { source_id: summitSource.id, campaign_id: forNorthgate.id }), /another business/)
    await assert.rejects(admin('move_source', { source_id: ownSource, campaign_id: forSummit.id }), /another business/)
    pass('a lead keeps its business, and leads and sources move only between that business\'s campaigns')

    // Who a campaign is for changes only before it has leads.
    await assert.rejects(admin('update_campaign', { campaign_id: forSummit.id, client_relationship_id: northgate }), /already has leads/)
    await assert.rejects(admin('update_campaign', { campaign_id: own, client_relationship_id: summit }), /already has leads/)
    await assert.rejects(db.query('update campaigns set client_relationship_id=null where id=$1', [forSummit.id]), /already has leads/)
    assert.equal((await admin('update_campaign', { campaign_id: second.id, client_relationship_id: northgate })).client_relationship_id, northgate)
    assert.equal((await admin('update_campaign', { campaign_id: second.id, client_relationship_id: '' })).client_relationship_id, null)
    assert.equal((await admin('update_campaign', { campaign_id: forSummit.id, name: 'Repairs', stage_set: 'sales' })).client_relationship_id, summit, 'other edits leave the owner alone')
    assert.deepEqual(await q('select name,stage_set from campaigns where id=$1', [forSummit.id]), [{ name: 'Repairs', stage_set: 'sales' }])
    pass('a campaign\'s business changes only while it has no leads; its name and stage names change freely')

    // Booking payments run on the workspace's own Stripe account.
    await assert.rejects(admin('update_source', { source_id: summitSource.id, fields: { pay_amount_cents: 29700 } }), /cannot take payment/)
    await admin('update_source', { source_id: summitSource.id, fields: { pay_amount_cents: null, meeting_title: 'Free estimate' } })
    await admin('update_source', { source_id: ownSource, fields: { pay_amount_cents: 29700 } })
    const paying = await admin('create', { name: 'Paid offer' })
    const payingSource = (await q('select id from campaign_sources where campaign_id=$1', [paying.id]))[0]
    await admin('update_source', { source_id: payingSource.id, fields: { pay_amount_cents: 100 } })
    await assert.rejects(admin('update_campaign', { campaign_id: paying.id, client_relationship_id: summit }), /Remove payment/)
    pass('a client\'s campaign cannot take booking payment; the workspace\'s own still can')

    // The booking page names the business, and a lead's link opens only that business's pages.
    const summitPage = (await q('select campaign_booking_page($1,$2,$3) v', ['summit-estimate', null, summitLead.reference]))[0].v
    assert.equal(summitPage.sender_name, 'Summit Garage Doors'); assert.equal(summitPage.client_owned, true); assert.equal(summitPage.workspace_name, 'Synthetic agency')
    assert.equal(summitPage.lead.first_name, 'Carla')
    assert.equal((await q('select campaign_booking_page($1,$2,$3) v', ['summit-estimate', null, ownLead.reference]))[0].v.lead, null, 'the workspace\'s own lead is not Summit\'s')
    const ownPage = (await q('select campaign_booking_page($1,$2,$3) v', ['teardown', null, ownLead.reference]))[0].v
    assert.equal(ownPage.sender_name, 'Synthetic agency'); assert.equal(ownPage.client_owned, false); assert.equal(ownPage.lead.first_name, 'Carla')
    assert.equal((await q('select campaign_booking_page($1,$2,$3) v', ['teardown', null, summitLead.reference]))[0].v.lead, null)
    pass('the booking page names the client on a client\'s campaign and opens only for that business\'s lead')

    // A registration is assigned to a business; the columns are service-only like the rest of the table.
    await q("insert into signalhouse_accounts(id,workspace_id,group_id,config_encrypted) values($1,$2,'G1234567','x')", [id(40), ws])
    await q("insert into signalhouse_registrations(workspace_id,account_id,external_id,status,client_relationship_id,brand_external_id) values($1,$2,'C1','ACTIVE',null,'B1'),($1,$2,'C2','ACTIVE',$3,'B2')", [ws, id(40), summit])
    assert.deepEqual(await q('select external_id,client_relationship_id owner from signalhouse_registrations order by external_id'), [{ external_id: 'C1', owner: null }, { external_id: 'C2', owner: summit }])
    for (const role of ['anon', 'authenticated']) {
        await db.exec(`set role ${role}`)
        await assert.rejects(db.query('select client_relationship_id from campaigns'), /permission/)
        await assert.rejects(db.query('select client_relationship_id from signalhouse_registrations'), /permission/)
        await assert.rejects(db.query('select campaign_admin($1,$2)', ['create', { workspace_id: ws, actor_id: owner, name: 'x' }]), /permission/)
        await db.exec('reset role')
    }
    pass('registrations carry the business they were made for, and browser roles still reach none of it')

    console.log(`Client campaigns SQL: ${checks} checks passed.`)
} finally {
    await db.close()
}
