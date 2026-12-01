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

## The screens (step 2)

Everything here is for owners and admins who have Campaigns, as before. A client's own staff see none of it.

- **New campaign** asks who it is for: the workspace itself (the default) or one of its current clients, with one line on whether that business can text yet. `…/campaigns/new?client=<id>` starts on a client.
- **A campaign's header** says `For {client}` and links to the client's page. Its **Settings** tab says who it is for, the name its texts go out under, and whether a number is ready. **Change** opens a dialog; the database allows it only while the campaign has no leads. The number is still picked on Text flows, from that business's numbers only.
- **The sidebar** lists the workspace's own campaigns first, then campaigns for clients under a small `For clients` label, each named by its client with the campaign's name after it.
- **A client's page** has a **Campaigns** tab (between Connections and Files and notes): the client's campaigns as rows (name, how many not booked, status), `New campaign`, and one line on whether the client can be texted.
- **SignalHouse settings**: every 10DLC registration has a **For** choice, the workspace or a client. Changing it is refused while campaigns, sources or leads use its numbers. A number's row names its client.
- **A lead's page** has a `Customer of` row on a client's campaign. **Comms → Leads** adds the client's name to the row's small line (`SMS · Summit Garage Doors · Repairs · Booked`). That is wording only: no read, unread or alert rule changed.

Speed (app_speed.md §2):

- **Campaign and lead pages, and the sidebar:** the client's name comes inside the campaign read they already make (a joined column). No request is added.
- **New campaign and SignalHouse settings:** one bounded read of the workspace's clients (up to 500 names), in parallel with the reads the page already makes. New campaign also reads the numbers, in the same parallel step.
- **Changing who a campaign is for:** the clients are read when Change is pressed, never with the campaign page.
- **The client page's Campaigns tab:** nothing is read until the tab is first opened or pointed at. Then one request makes two parallel reads, plus one for lead counts when the client has campaigns.
- **Comms → Leads:** the leads read carries one more column. The clients' names are read beside the sources (in parallel), and only when a listed lead belongs to a client, so nothing is added for the workspace's own leads. If that read fails the name is left off.

Not built, and why: the plan's opt-out count on the Settings tab would add a count read to every opening of a campaign's page, so it is left out; a lead's own opt-out shows on the lead.

## Wording per campaign (step 3)

- **Stage names.** A campaign's Settings tab has **Stage names**: Sales calls (the names used so far), Home services, or Appointments. Only four words change, and nothing else: the stages, the rules that move a lead and the stored values stay the same for every campaign.

  | Stage | Sales calls | Home services | Appointments |
  | --- | --- | --- | --- |
  | `not_booked` | Not booked | New | New |
  | `booked` | Booked | Estimate booked | Appointment booked |
  | `showed` | Showed | Estimate done | Came in |
  | `sold` | Sold | Won | Patient |

  Paid, not booked, No-show and Lost read the same in every set. The pipeline, the leads table, the lead's page (its stage choice, its activity, and **Mark sold / Mark won / Mark as patient**), text flows and the Comms Leads row all ask the campaign's set (`campaignStageLabel` in `lib/campaigns/model.ts`).
- **`{sender_name}`** is a new field in text flows: the campaign's client, else the workspace. Starter flows added to a client's campaign say `from {sender_name}` where the workspace's own say `from Scaylup`. A lead with no setter hears from `the {client} team` on a client's campaign. On the workspace's own campaigns that fallback and the starter wording are unchanged.
- **The booking page** of a client's campaign shows the client's name and not the agency's logo. The embedded page already shows neither.

Speed: the stage set comes with the campaign row the pages already read. In Comms it comes with the sources read (a joined column). The flow worker reads the campaign's sender beside the source it already reads, in parallel; if that read fails the text goes out worded as the workspace's own. Adding starter flows makes one small read. The client's booking page makes one read fewer (no logo).

## Evidence

- `scripts/validate-client-campaigns-sql.mjs` replays every migration and checks ten behaviours, including: one lead per phone per business, a repeat form updating only its own lead, the inbound lookup never crossing businesses, STOP staying with one business, the owner not changing, no payment on a client's campaign, and browser roles reaching none of it. It runs in CI.
- `tests/client-campaigns.test.ts`, and `tests/client-campaign-screens.test.ts` for step 2.
- **Not verified:** a real text to a client's customer. That needs a client with an approved 10DLC registration and a number.

## Rollout and rollback

1. Apply the migration in production, then check the new columns, the index `campaign_leads_owner_phone`, and that `campaign_leads_workspace_id_phone_e164_key` is gone.
2. Merge. The existing campaign behaves as before; nothing visible changes in this step.

Rollback: revert the application. Keep the columns and the index. The earlier application works against them, because every existing campaign and lead is the workspace's own.

## Still to come

Nothing further is planned under this heading.

Not planned here: access for the client's own staff, payments on a client's campaign, registering brands or buying numbers through SignalHouse's API, new source types, and the client's name in push notifications.
