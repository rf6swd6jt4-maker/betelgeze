// Client chat alerts against the REAL combined schema (every committed migration replayed in memory).
// Regression for 7 December 2026: client_messages has its own read_at column, so a PL/pgSQL variable of
// the same name made prepare_chat_push_delivery fail ("column reference read_at is ambiguous") for every
// client conversation, and no client message ever alerted (app-alerts.md, 7 Dec 2026).
// No credentials, no Supabase connection, nothing sent.
import assert from 'node:assert/strict'
import { replayFullSchema } from './assignment-full-schema/replay.mjs'

const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const ws = id(1), seller = id(2), manager = id(3), client = id(10)
const { db } = await replayFullSchema()
const q = async (sql, args = []) => (await db.query(sql, args)).rows
let checks = 0
const pass = label => { checks++; console.log(`PASS ${checks}: ${label}`) }
let lease = 70
const prepare = async (fn, job) => {
    const token = id(lease++)
    await q("update chat_push_deliveries set status='processing',lease_token=$2,lease_until=now()+interval '1 minute' where id=$1", [job, token])
    return (await q(`select ${fn}($1,$2) v`, [job, token]))[0].v
}
const inbound = async at => (await q(`insert into client_messages(workspace_id,relationship_id,direction,provider,status,created_at,sender_kind)
    values($1,$2,'inbound','whatsapp','delivered',$3,'client') returning id`, [ws, client, at]))[0].id
const jobFor = async (message, user) => (await q('select id from chat_push_deliveries where message_id=$1 and user_id=$2', [message, user]))[0]?.id

try {
    await db.exec('set session_replication_role = replica')
    for (const [user, name] of [[seller, 'seller'], [manager, 'manager']]) await q("insert into auth.users(id,email,raw_user_meta_data) values($1,$2,jsonb_build_object('username',$3::text))", [user, `${name}@example.invalid`, name])
    await q("insert into workspaces(id,name,slug) values($1,'Synthetic','synthetic')", [ws])
    await q("insert into workspace_memberships(workspace_id,user_id,role) values($1,$2,'owner'),($1,$3,'staff')", [ws, seller, manager])
    await q(`insert into relationships(id,workspace_id,primary_person_name,business_name,status,seller_user_id,fulfilment_manager_user_id)
        values($1,$2,'Rachel Kim','Summit Garage Doors','active',$3,$4)`, [client, ws, seller, manager])
    await q("insert into web_push_subscriptions(id,user_id,device_id,endpoint,p256dh,auth) values($1,$2,$3,'https://push.example.invalid/manager','p','a')", [id(30), manager, id(31)])
    // Messages are inserted with triggers off (encryption needs a real content key), except the push
    // trigger under test, which is made to fire anyway.
    await db.exec('alter table client_messages enable always trigger enqueue_client_chat_push')

    const columns = (await q("select column_name from information_schema.columns where table_schema='public' and table_name='client_messages' and column_name='read_at'")).length
    assert.equal(columns, 1, 'the real schema has client_messages.read_at, the column that collided')
    pass('the replayed schema has client_messages.read_at, as production does')

    const first = await inbound(new Date(Date.now() - 60_000).toISOString())
    const firstJob = await jobFor(first, manager)
    assert.ok(firstJob, 'an inbound client message enqueues a job for the subscribed manager')
    const prepared = await prepare('prepare_chat_push_delivery', firstJob)
    assert.deepEqual(prepared, { state: 'send', unreadCount: 1 })
    pass('an inbound client message reaches the send state with its unread count (failed with "read_at is ambiguous" before)')

    const withSubscription = await prepare('prepare_chat_push_subscription', firstJob)
    assert.equal(withSubscription.state, 'send')
    assert.equal(withSubscription.subscription.endpoint, 'https://push.example.invalid/manager')
    pass('the worker\'s subscription check returns the device for the same job')

    const second = await inbound(new Date().toISOString())
    await q('insert into communication_read_cursors(workspace_id,relationship_id,user_id,last_read_message_id,last_read_at) values($1,$2,$3,$4,now())', [ws, client, manager, first])
    assert.deepEqual(await prepare('prepare_chat_push_delivery', firstJob), { state: 'read' })
    assert.deepEqual(await prepare('prepare_chat_push_delivery', await jobFor(second, manager)), { state: 'send', unreadCount: 1 })
    pass('a message the manager has read is skipped; only messages after the read cursor are counted')

    await q(`insert into client_messages(workspace_id,relationship_id,direction,provider,status,sender_kind) values($1,$2,'outbound','whatsapp','sent','staff')`, [ws, client])
    assert.equal((await q("select count(*)::int n from chat_push_deliveries where conversation_kind='client'"))[0].n, 2)
    pass('outbound client messages still alert nobody')

    console.log(`Client chat push SQL: ${checks} checks passed.`)
} finally {
    await db.close()
}
