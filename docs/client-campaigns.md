# Client on a campaign

Status: step 1 of 3 built (ownership in the database and the sending rules; no screen changes yet). Apply `20261201010000_campaign_client_ownership.sql` in production before the application: the campaign pages read its columns. Still a pilot, behind `CAMPAIGNS_PILOT_USERS` (owners and admins only).

Why: Campaigns assumed one business, the workspace, was doing the texting. To run text automations for a client's customers, a campaign must be able to belong to that client: their customers, their name, their numbers, their opt-outs. The plan was approved on 1 December 2026. The screens are drawn in the Client campaigns mockup (https://claude.ai/artifact/NSR9EuM7ATLoAJr99BF5yY).

## The rules

- **Who a campaign is for.** `campaigns.client_relationship_id` is one of the workspace's clients, or null for the workspace's own leads. Every campaign made before this change is the workspace's own. A campaign's client can change only while it has no leads, because consent, conversations and opt-outs belong to the business that texted.
- **Who a lead belongs to.** A lead takes its campaign's business when it is made (`campaign_leads.client_relationship_id`) and keeps it. There is one lead per phone per business: the same person can be the workspace's own lead and a client's lead as two separate leads, each with its own conversation, flows and opt-out. A lead and a source move only between one business's campaigns. (`campaign_leads.relationship_id` is something else: the client a sold lead became.)
- **Opt-outs.** STOP opts the person out of the business that texted them, because consent is stored on the lead. SignalHouse also suppresses sends itself; whether it does so per registration or for the whole account is not confirmed, and it can only block more, never less.
- **Whose numbers.** A 10DLC registration is assigned to the business it was registered for (`signalhouse_registrations.client_relationship_id`, null for the workspace itself), and its numbers belong to that business. A campaign is offered, and accepts, only its own business's numbers. A text is refused before it is stored or sent if its number belongs to another business.
- **Inbound texts.** A text arrives on a number, the number belongs to one business, and the lead is that business's lead with the sender's phone. There is no fallback to another business's lead. A text to a number Betelgeze does not know, or from someone who is not that business's lead, stays in `signalhouse_webhook_events` and is not shown, as unknown senders already are. Who is alerted, what counts as unread and the push wording are unchanged (`app-alerts.md`, 1 December 2026).
- **Payment.** A client's campaign cannot take booking payment yet: Checkout runs on the workspace's own Stripe account.
- **Access.** Unchanged: owners and admins on the pilot list. Nobody at the client sees anything.

## Data

Migration `20261201010000_campaign_client_ownership.sql`, additive:

- `campaigns.client_relationship_id`, `campaigns.stage_set` (`sales`, `home` or `clinic`; the names shown for the same seven stages, used from step 3).
- `campaign_leads.client_relationship_id`, with the unique index `campaign_leads_owner_phone` on workspace, phone and business replacing `unique(workspace_id, phone_e164)`. Phone stays the second column, so a lookup by workspace and phone is indexed as before.
- `signalhouse_registrations.client_relationship_id` and `brand_external_id` (SignalHouse's brand id, read on each sync).
- Triggers `campaign_owner_guard` (a campaign's client is a client of the same workspace, and does not change once it has leads) and `campaign_lead_owner` (a lead takes and keeps its campaign's business).
- `campaign_admin`, `campaign_intake`, `campaign_booking_lead` and `campaign_booking_page` replaced with the same signatures. The booking page function also returns `sender_name` and `client_owned`.

## Speed assessment (app_speed.md §2)

- **Pages:** the campaign and source pages read two more columns in the campaign read they already make, and filter the numbers they already load. No request is added and none becomes serial.
- **Sending a text:** the business check uses the registration and lead rows already read. No extra read.
- **An inbound text:** one more indexed read (the number's registration) in the webhook, after the delivery is stored and answered. It is on no screen's path.
- **Writes:** the lead's unique index is replaced one for one. A lead insert and a change of a lead's campaign run one small trigger with a primary-key read.

## Evidence

- `scripts/validate-client-campaigns-sql.mjs` replays every migration and checks ten behaviours, including: one lead per phone per business, a repeat form updating only its own lead, the inbound lookup never crossing businesses, STOP staying with one business, the owner not changing, no payment on a client's campaign, and browser roles reaching none of it. It runs in CI.
- `tests/client-campaigns.test.ts`.
- **Not verified:** a real text to a client's customer. That needs a client with an approved 10DLC registration and a number.

## Rollout and rollback

1. Apply the migration in production, then check the new columns, the index `campaign_leads_owner_phone`, and that `campaign_leads_workspace_id_phone_e164_key` is gone.
2. Merge. The existing campaign behaves as before; nothing visible changes in this step.

Rollback: revert the application. Keep the columns and the index. The earlier application works against them, because every existing campaign and lead is the workspace's own.

## Still to come

Step 2, the screens: who a new campaign is for, the campaign's Settings tab, a Campaigns tab on the client's page, a "For" picker on each registration, and the client's name in the sidebar and Comms. Step 3, wording: stage names per campaign, `{sender_name}` in flows, and the client's name on the booking page.

Not planned here: access for the client's own staff, payments on a client's campaign, registering brands or buying numbers through SignalHouse's API, new source types, and the client's name in push notifications.
