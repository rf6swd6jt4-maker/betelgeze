# Today layout

The redesigned workspace shell: a **sidebar of names** on the left (Today, the workspace destinations, then your
clients), a **work area** showing what you opened, and **Comms docked on the right** when you ask for it, with no
visible tab strip and no client column. Everything that belongs to a client lives on that client's page, behind tabs.
It is selected per workspace by `WORKSPACE_TODAY_LAYOUT` (see `.env.example` and `lib/workspace-layout.ts`); everyone
else keeps the tabbed shell. Mockups, oldest first: the first cockpit
(https://claude.ai/artifact/TE7Yan13qkzgMzDv2f37Rn), the client rail that replaced its Today column
(https://claude.ai/artifact/XK4YHnSgRiqYViDYQPjUhK), and the client page the current build follows
(https://claude.ai/artifact/NwHRenwtiv5YsaG22XV1MD).

## Principle: change what surrounds the work area, not how it works

Measured speed (`docs/performance-baseline/shell-revamp-baseline-2026-11-15.md`) comes from the shell's resident tab
model: up to eight destinations stay mounted, so returning to one is a 30-160 ms p95 switch instead of a 1.3-2.6 s
first load. The Today layout keeps that model and hides only its strip:

- Opening anything from the sidebar, the Today page, a link, a tab of a client's page or the breadcrumb goes through
  the shell's existing owners (`openWorkspaceTab`, `switchTab`, `navigateActiveTab`). An already-resident destination
  is re-activated (memory switch); a new one becomes a hidden resident tab.
- Draft departure checks, history, scroll and filters per destination and native panel caching are unchanged, because
  they belong to the same owners as before.

## Sidebar, client page and Clients (built on `client-pages`, 21 November 2026)

Decided with the person from the approved mockup: navigation is split by client, not by kind of record, and the
interface is flat (docs/ui-standards.md, "Design language"). The look applies to the whole workspace, in both layouts,
because it lives in the shared primitives and tokens; the structure below is the Today layout only.

- **Sidebar** (`components/workspace/ClientRail.tsx`). From `md` up it is a full-height column, flush left with a
  hairline edge, 15rem wide, headed by the workspace's mark and name; the top bar starts beside it. It shows names
  at desktop width and starts folded between `md` and `lg`, until the person chooses otherwise with the top bar's toggle (3.25rem of marks, widening over the page on hover as the rail did; CSS only,
  `--workspace-sidebar-width` does not change while hovering). Order: **Today**, **Clients**, Library, Staff, Settings,
  then `Your clients` with a find box from nine clients. Communications follows Clients only where the docked panel is
  not offered. There is no More: Relationships became Clients; Onboarding and Client Connections are tabs on each
  client's page; Admin and Onboarding Builder are reached from Settings (two links under its heading; the sidebar marks
  Settings while Admin is open). Someone who cannot open Clients keeps Onboarding and Client Connections as rows. The
  first paint is already laid out: the shell renders the sidebar's width in a style tag and the top bar's offset keys
  on the server-rendered shell root. A person who folded it sees it fold once the stored choice is read.
- **Top bar.** At `lg` the left corner is a breadcrumb: the destination's name, `Clients / client` on a client's page,
  `Clients / client / record` on a record of theirs (the first two parts lead back), and elsewhere the full path from
  the page's address, such as `Settings / SignalHouse / number` (`lib/workspace-breadcrumb.ts`; each part leads back). Below `lg` the strip is the
  same breadcrumb with the same ways back (see "Phones" below). Search, presence, Comms, New and the account menu are
  unchanged from `md` up.
- **No client column.** The breadcrumb and the client's page replace it at desktop width, so the work area is never
  narrowed by it and framed pages are told the column is closed. Below `lg` the context sheet still opens from the
  strip on records that belong to a client.
- **Client page** (`lib/client-page.ts`, `ClientDetail` in `NativeRelationshipsPanel.tsx`; rebuilt on
  `client-overview`, 21 November 2026, from the second version of the mockup). One header on the client's page:
  initials, name, stage, business, the primary **Chat**, and the tabs **Overview**, **Work**, **Onboarding**,
  **Connections**, **Files and notes** (and **Campaigns** before Files and notes for someone who has Campaigns,
  `docs/client-campaigns.md`). The tabs are sections of the relationship page (`?tab=`), so the client is one
  resident destination, switching is in place, and no frame is involved. A section the person may not open is never
  shown, whatever the address says. Someone who cannot open the relationship page keeps the standalone pages they may
  open (`work/<id>`, `onboarding/<id>`, Client Connections narrowed to the client), each under the same header.
  - *Overview* has no cards. The main column is the client's values, **Next up** (the first five items of their
    queue, one line each, leading to Work), **Services** (one line each; the name opens the service), **Engagement**
    (three numbers with a trend line each) and the danger zone. Beside it the **Details** column holds everything about
    the client as plain rows: the editable details, manager, source and onboarding status; **Contact** (each way to
    reach them is a row that opens the dialog its card opened); **Activity**; and **Notes**. Narrower than 56rem the
    two columns become one list in reading order (see "Phones" below). Every dialog and command is unchanged: `RelationshipServicesWorkspace` still owns them and
    hands its parts to the page (`render`), and `RelationshipBackgroundEditor` still owns the draft and hands out its
    fields (`RelationshipBackgroundFields`).
  - *Work* is the client's whole queue, one line each with paging and Refresh, and the service timeline, which moved
    here from the top of the page.
  - *Onboarding* (`ClientOnboardingSection`) shows progress, each step with what the client submitted, the link
    controls and, for admins, the access links. It reads `GET .../relationships/<id>/onboarding`, which follows the
    onboarding record page step for step: the same panel check, relationship checks, list of sessions the person may
    open and access-scoped loader (`lib/onboarding/staff-detail.ts`, moved out of the page unchanged so both use it).
    Restarting or archiving onboarding and the client-view preview stay on the full record, linked from the section.
  - *Connections* (`ClientConnections`) is the existing connections workspace narrowed to the client, without its
    page frame, fed by `GET .../relationships/<id>/connections`: the same two reads as the Client Connections page,
    behind the same panel check plus the relationship access check.
  - *Files and notes* is the attachments block.
  - *Chat* is on every tab, because every tab is the client's own page. The framed full records still carry the
    header (`FramedClientPageHeader`) and ask the shell through the bridge's `client-chat` message.
  - *Reads.* Overview, Work and Files draw on the page's own snapshot and the per-section reads the record page
    already made (queue, services, contacts, engagement, timeline, attachments), each still triggered only when its
    part is on screen; a hidden section reads nothing. Onboarding and Connections each make one read the first time
    they are opened or pointed at, shared and deduplicated (`lib/client-section-read.ts`), kept while the page is
    open, and not repeated within a minute. Nothing polls.
- **Clients** (`ClientsTable` in `NativeRelationshipsPanel.tsx`). The relationships list as one table: client, stage,
  manager, services, open work, updated. Saved views in one rail (All, Open work, No manager, No services, then the
  service stages) are answered from the rows already read, so choosing one is instant; the address carries `?view=`,
  and an older `?serviceStage=` link is restated once. Manager names ride on the creators' profile lookup: the same
  single query, with a few more ids.
- **Not built.** The mockup's Onboarding, Connections and Last message columns, and its "Onboarding stuck" and
  "Connection broken" views: each needs a read the Clients list does not make today, which `app_speed.md` requires
  the person to accept first. Per-client unread marks in the sidebar and a Today count: the shell's unread owner
  exposes only a total, and widening it is an alerts change. The docked chat following the selected client.
- **Still reachable, no longer in the sidebar:** the Onboarding and Client Connections lists and Admin, by address,
  search, and (Admin) Settings. The tabbed layout is unchanged in structure.
- **Speed.** No request, subscription, timer or resident frame is added to launch, navigation or switching.
  Opening the Clients list makes the same reads (one profile query carries manager ids too). Opening a client reads
  its snapshot, queue, services, contacts and engagement; the timeline now waits for the Work tab and the access links
  for the Onboarding tab, and the engagement read happens when the page opens instead of when it is scrolled to.
  Opening Onboarding or Connections costs one request instead of a framed document. Pointing at either tab starts its
  read early, so a read can be made for a tab the person then does not open (at most once a minute per client and
  section). Nothing was measured signed in; the pilot comparison in slice 5 still applies.
- **Checked:** unit tests (`tests/today-layout.test.ts`, `tests/flat-design-language.test.ts`), and
  `scripts/serve-client-rail-fixture.mjs`, which runs the real sidebar, Today sections, client header, summary, table
  and shared primitives with synthetic data at desktop and phone width, including the Overview's Details column,
  the engagement trends and the Onboarding section against synthetic reads. **Not checked:** the signed-in app; the
  real services workspace, contact rows and Connections section inside the client page (they need the app's data and
  server actions); the two new endpoints against real sessions and access scopes; real data volumes; a phone.

## Phones (built on `phone-layout`, 21 November 2026)

The person's report after using the two builds above on a phone: the bar's middle item, Clients, opened a floating
panel from the left that held more than clients, and the client page was confusing. Both were true. The panel was the
old sidebar drawer (Clients, Library, Staff, Settings, the names, and also search, back, forward and the create
actions), and a narrow Overview opened on the six editable detail fields with the work three screens down.

- **Bottom bar** (`PhoneBottomBar`): **Today, Clients, Comms, More.** Each opens the destination it names as a page,
  through `openTodayDestination`. Clients is the Clients page and stays current on a client's own page, so pressing it
  there is the way back to the list. More is a menu that rises from the More item: the destinations the bar has no
  item for (`phoneBarRest`: Library, Staff, Settings; Onboarding and Client Connections for someone who cannot open
  Clients), as the sidebar's own rows through the same `openRailDestination`, then Back and Forward for the
  destination in front. The bar's height, the space it reserves, when it hides and its Comms item and count are
  untouched; the menu and its dismiss surface are children of the bar, so an open conversation or the keyboard hides
  them with it.
- **No sidebar and no drawer on a phone.** The sidebar is `max-md:hidden` in this layout, its dismiss surface is not
  rendered, and `ClientRail` does not read its list while the window is narrower than `md` (it reads when the window
  widens). What the drawer held has its own place: **search** and **New** are icon buttons in the top bar, where they
  are from `md` up; the breadcrumb in the strip leads back up.
- **Strip.** Below `lg` it shows the breadcrumb (`Clients / client`, `Clients / client / record`) with the earlier
  parts as buttons, instead of the same words as plain text. Its height and the context button are unchanged.
- **Clients on a phone.** The table drops its headings and becomes 56px rows: mark, name, and under it the business
  and `n open`; the stage at the right. Names are no longer cut to make room for the Open work column.
- **Client page on a phone** (and wherever the page is narrower than 56rem). The five tabs fit the screen (`Files`
  for `Files and notes`, the strip running to the screen edges). Overview is one list in reading order: values,
  Next up, Services, Contact, Details (manager, source and onboarding status, then the editable record), Notes,
  Activity, Engagement, and the danger zone last. The two columns are one DOM order with `display: contents` and
  `order-*` below `@4xl`, so nothing is rendered twice and the wide layout is unchanged. Property rows are one size
  (44px with a 16px value on a phone, 36px above), Engagement stays three across, and Activity and Engagement hold
  their height while they wait, so the page does not jump.
- **Also changed from `md` up, because the rows are shared:** the Details label column is 6rem (Last message no
  longer wraps), and editable rows are 36px like the rows around them, with typed values on the same edge.
- **Alerts and speed.** No reading, unread, receipt, activity or alert rule changes and no Communications file is
  edited; the bar's geometry block in `globals.css` is untouched. `app-alerts.md` still describes the Clients item as
  "the drawer"; its wording was not edited and needs the person's permission. On a phone, launch makes one request
  fewer (the sidebar's client list). With the new order, a narrow Overview reads engagement when Details, Activity
  or Engagement nears the screen instead of at open, as it did before the client page was rebuilt; from `@4xl` it is
  still read at open. Nothing else about reads changes, and nothing was measured signed in.
- **Lost on a phone:** the names list in the sidebar (the Clients page and search replace it). Nothing else.
- **Checked:** unit tests (two new: the bar and its menu; the narrow Overview order and row sizes), and the client
  rail fixture at 375px, 834px and 1440px: the bar and More menu, zero client-list reads on a phone, the Clients rows,
  the five tabs fitting without scrolling, the Overview order, row sizes, and the Onboarding tab. **Not checked:** the
  signed-in app (the fixture's shell is a stand-in, so the real top bar, strip, search popup and New menu on a phone
  were not seen), a physical phone, the keyboard or a notch with the menu open.

## History: the client rail (16 November 2026)

Replaced on 21 November 2026 by the section above. The read (`GET .../client-rail`), the opening rule, Today as a
page, the docked Comms panel and the phone bottom bar described here still apply; the narrow rail of initials is now
the sidebar's folded state, More is gone, `ClientSummary` holds only properties, and the client column no longer
shows at desktop width.

Decided with the person after the declutter passes: the same thing was reachable from too many buttons, and the screen
had no single organising idea. Now you work on a client, and each thing has one way in.

- **Rail** (`components/workspace/ClientRail.tsx`). It takes the sidebar's place in the Today layout, in the same frosted
  box. From `md` up it is 4rem of initials; with a mouse it widens to 17rem **over** the page on hover (CSS only:
  `--workspace-sidebar-width` does not change, so nothing moves and the shell does not re-render), and the top bar's
  sidebar toggle pins it open, which does move the page as before. Touch tablets have no hover, so they keep the narrow
  rail until pinned. Below `md` it is the existing slide-in drawer with names. Order: **Today**; clients; then Library,
  Staff and Settings, with Relationships, Onboarding, Client Connections, Onboarding Builder and Admin behind **More**
  (More opens only when pressed; a destination behind a closed More marks the More row). The rail never rearranges
  itself, and a client's tile is marked on their page and on any record of theirs. Framed pages reserve room for the
  client column only while it is really beside them (`context-set`), so the docked Comms panel leaves no gap. A find box appears from nine clients.
- **Client list read** (`GET /api/workspaces/<slug>/client-rail`, `lib/client-rail.ts`). Three columns of current
  (non-archived) relationships the person may open, in name order, at most 60; a longer list says so and links to
  Relationships. It follows `relationships_workspace_person_idx` and stops after the limit, instead of the
  Relationships panel's whole list with its service, work, channel and creator lookups. Members whose access is scoped
  get only their relationships; people who cannot open Relationships get no names. One read per shell, a quiet re-read
  when the window returns after five minutes, and one when a relationship is created. No polling. Legacy clients that
  have no relationship record are not in the rail; they remain in Relationships.
- **Opening rule.** A client opens its relationship page through `openWorkspaceTab`, so each client is its own resident
  destination. A rail destination (`openTodayDestination`) is a place to return to: if you are already in it you go to
  its first page; if it is open elsewhere you switch back to it as you left it; otherwise it opens as a new resident.
- **Today is a page.** The queue destination, titled Today, is the same `PersonalWorkQueue` as before, so nothing it
  shows is lost. For owners and admins `TodaySide` sits beside it (below it when the work area is narrower than 56rem):
  Needs attention (at most four rows, identical items merged) and the Team queue, which always starts closed and is read
  only when opened. The Today column, its phone sheet, the "Still open" list and the Open queue / Open staff buttons are
  gone. Needs attention is read when Today is shown, at most once a minute, not at every shell start.
- **The client's own page** carries what the client column showed beside it (`ClientSummary`): email and phone with
  copy, manager and source as `DetailFields`, the lifecycle stage as a header label, then Chat, Onboarding, Fulfilment
  and Client Connections. It renders the context the page already loads; no request is added.
- **The client column stays beside records that belong to a client** (work items, assets, notes, onboarding), in its
  dense form, and is not shown on the client's own page. It has no hide control in this layout. Its Chat is one button.
- **Comms is a docked panel**, flush to the right edge under the top bar, `--workspace-dock-width` wide. `Comms` in the
  top bar opens the conversation list; Chat on a client's page or in the client column opens that client's
  conversation, which is on screen only beside that client's own pages. While the panel is on screen the work area ends
  where it begins (`body[data-workspace-dock="shown"]`), so framed pages are no longer overlapped, and the client
  column gives way to it. There is no "Open full view" and, where the panel is offered, no Communications entry in the
  rail. Below `lg` the panel is not offered and Communications is the full destination, reached from the rail.
- **Unchanged here:** the docked frame, its owner (`DockedCommunications`), when it is named as on screen, the read
  rule and every Communications file. Only where its buttons live and where it sits changed. `app-alerts.md` (entry of
  16 November 2026) and `app_speed.md` section 7 describe the panel; their wording was updated with the person's
  permission ("Ship, update contracts"), with no rule change.
- **Phone bottom bar** (`PhoneBottomBar`, built on `phone-bottom-bar` with the person's explicit permission; see
  `app-alerts.md`). Below `md`: Today, Clients and Comms. Clients opens the same drawer as before, which on phones no
  longer repeats Today or Communications; the top bar's sidebar button and the strip's Today button are gone there.
  The mockup's fourth item, More, is not a separate button because the Clients drawer already holds every other
  destination. The work area ends where the bar begins (`--workspace-bottom-bar`, set and used only while the bar is on screen; no existing sizing rule is edited). The bar hides
  while the on-screen keyboard is up and while a phone conversation is open; that conversation is a separate
  full-screen layer whose geometry is untouched. Not checked on a real phone.
- **Not built:** per-client unread marks on the rail (the shell's unread owner exposes only a total, and widening it
  is an alerts change) and the docked chat following the selected client.
- **Speed.** Launch in this layout adds the client list read (above) and no longer reads Needs attention unless Today is
  shown. The rail adds no subscription or timer, and hovering it runs no script. Nothing was measured signed in; the
  pilot comparison in slice 5 still applies.
- **Checked:** unit tests (`tests/today-layout.test.ts`), and `scripts/serve-client-rail-fixture.mjs`, which runs the
  real rail, Today sections, client summary and client column with synthetic data. **Not checked:** the signed-in app,
  WebKit, real data volumes, a phone.

## History: the slices before the client rail

Kept as the record of how the layout was built. The Today column, its sheet, "Still open" and the Context / Chat switch
described below were replaced by the section above; the resident model, the open-item limit, the docked frame and its
owner, the Team read and the declutter passes still apply.


1. **Frame and Today column.** From `lg` up: hide the tabs (the strip stays for its context-panel controls), add the Today column between the sidebar
   and the work area, open items through `openWorkspaceTab`, mark the active item. Below `lg` the layout keeps the tab
   strip and no column (phones are slice 2). Nothing changes when the switch is off.
2. **Phones and tablets.** Below `lg` the tabs are hidden too, and a **Today** button in the strip opens the same
   column as a left `SideDrawer` sheet; choosing an item closes the sheet and opens it through `openWorkspaceTab`.
   The sheet opens by itself once at launch when the shell starts on the workspace home or queue. It mounts only while
   open (no fetches while closed), closes on navigation, tab switches and the other drawers, and reuses Needs
   attention and the queue cache when reopened within a minute.
3. **Open-item limit and finish.** Built on `today-layout-finish`.
   - *Limit.* With eight destinations open, opening a ninth drops the least recently used destination that is not
     mounted (`workspaceTabToEvict` in `lib/workspace-tabs.ts`) instead of replacing the one in front of the person.
     Mounted (resident) and active destinations are never candidates: an unmounted destination has no live owner and
     already passed its departure check when it left residency, so no unsaved draft can be dropped. The eviction rides
     the same `prepareNativeLeave` check and commit as the open, and is re-validated inside the commit; if the plan no
     longer holds, nothing happens. The tabbed layout keeps its old rule because its tabs are visible and closable.
   - *Column.* Rows use `ListCompactItem`: status and waiting time or effort, a title of up to two lines, then the
     client and deadline. The open record carries `aria-current` and the selection marker. Needs attention collapses
     (remembered per person and workspace on the device), shows its total as a red count and links to the rest. First
     loads show placeholder rows. Relative wording comes from `lib/today-column.ts` and its clock advances only with a
     Needs attention read, so no timer is added.
   - *Still open.* The other open destinations, most recently used first (at most five), so hidden tabs stay
     reachable. Choosing one re-activates it through `openWorkspaceTab`: a memory switch, no request.
   - *Work-area bar.* The strip shows the current destination's title and its loading mark where the tabs were.
   - Speed: no request, subscription, timer or resident owner is added. The column still makes one shared queue read
     and one Needs attention read; "Still open" and the title render from shell state already in memory.
4. **Comms in the client column and drawer.** Built on `today-layout-finish`; desktop width only. Authorized in
   `app-alerts.md` (docked chat, 15 November 2026) and `app_speed.md` section 7.
   - The client column gains a Context / Chat switch (`SegmentedSwitch`). Chat docks that client's conversation; the top
     bar's Comms button opens the conversation list as a floating drawer over the same column position.
   - Both are one `DockedCommunications` frame showing the existing Communications page at its phone layout, so reads,
     unread counts, drafts, sends and alerts run the page's own code. At most one dock exists. Nothing loads until it is
     asked for.
   - Returning to Context hides the dock without unloading it. Closing it, docking another client or opening the drawer
     first runs the frame's departure check; a chat that cannot confirm its work is saved stays, with a notice.
   - Record links inside the dock open in the work area through `openWorkspaceTab`. If the docked page navigates away
     from Communications, that destination opens in the work area and the dock returns to its chat.
   - Below `lg` there is no dock: Communications stays the full view from the sidebar.
   - The docked chat is wider than the context reference on wider windows (`--workspace-dock-width`: 20rem, 24rem from
     1280px, 26rem from 1440px, 30rem from 1680px), and native panels reserve that width while it shows. Legacy framed
     pages still reserve 20rem, so there the chat overlaps the page's right edge by the difference.
   - Not verified without a signed-in session: the real page inside the dock (layout at 20rem, composer, realtime),
     WebKit, and real read and alert behaviour. Check these in the pilot before widening.
   - *Mine / Team (added on `today-team-queue`).* Owners and admins get a `SegmentedSwitch` above the queue. Team shows
     other people's ready work with the owner's name, from `read_team_work_queue`: for each other member it calls the
     existing personal queue read and keeps that person's first four items and ready count, so Team always matches what
     each person sees, in their order. People take turns in the list and work in progress comes first. Bounded to 25
     members and 100 rows; descriptions are not sent. The read costs one personal queue read per other member, so it
     runs only when Team is chosen (never at shell start; the switch always opens on Mine) and is reused for a minute.
     Until the migration `20261115190000_team_work_queue.sql` is applied the Team view says "Needs a database update".
     `scripts/validate-team-queue-full-schema.mjs` checks it against every committed migration in CI.
   - *Team read on production (15 November 2026).* The migration was applied through the Supabase SQL Editor after a
     read-only check that the function was absent and its dependencies present. Installed as security definer,
     executable by `service_role` only. Measured with `explain analyze` for the pilot owner in the pilot workspace
     (7 memberships): Team read 309-341 ms execution over four runs; one personal queue read 49 ms; the membership
     count 0.15 ms. So the cost is about one personal read per other member, as designed. At the time it returned 2
     people with 7 ready items, at most 4 per person, not truncated. These are database execution times for one
     workspace at one moment: they exclude network, authentication and rendering, and are not a latency guarantee.
     The cost grows with members (bounded at 25) and with each person's queue. Not measured: the request end to end
     in the signed-in app.
   - *Declutter, pass 1 (`today-declutter`).* Decided from a screenshot of the real pilot screen, where three dense
     columns had equal weight. (a) From `lg` up the emptied tab strip row is removed (`display: none`), its height goes
     to the work area and the client column, and the context toggle moves to the top bar; below `lg` the strip stays for
     the Today and context buttons. The work-area title is gone at desktop width because every page states its own.
     (b) The queue is the first section and Needs attention the second, capped at four rows; identical items (same
     kind, title and client) merge into one row with a count that opens the full list. (c) The work item's
     Dependencies field is top-aligned: as an inline-block it aligned by its last line, so a wrapped list was lifted
     over the Parent row. No request, timer or resident owner changes; removing the strip removes one fixed layer.
   - *Declutter, pass 2: top bar (`today-top-bar`).* In the Today layout the five create icons become one `New` menu
     (`ListActionMenu` with a labelled trigger; each entry keeps its own permission and the menu is absent for someone
     who can create nothing), and presence shows three people, connected first, with the rest as a `+N` count whose
     tooltip names them. Back, forward, reload, search, Comms, the context toggle and the account menu are unchanged.
     The tabbed layout keeps its icon row and full presence. No request or subscription changes: the same presence
     roster is rendered shorter.
   - *Declutter, pass 3: client column (`today-client-column`).* `ShellRelationshipContextPanel` takes `dense`, set
     only by the Today layout: the "Relationship context" label and record id are gone, contact values lose their
     per-value labels, and manager and services are one line each (service and stage left, owner right; avatar only
     for service owners). In the fixture this took a three-service client from eleven lines to four. The same data is
     rendered; no request changes. The tabbed layout and standalone pages are unchanged.
   - *Declutter, pass 4: small noise (`today-quiet-details`).* In the Today layout's native panels the record
     reference line, the "Updated" stamp and the icon beside each field label are hidden by CSS; the reference is the
     title's tooltip. Everywhere, autosaving text fields no longer show an idle "saves automatically" note: the line
     appears only for an unsaved change, a save in flight, a confirmed save or a failure, with its height reserved.
     Pending and error wording is unchanged, so nothing is reported as saved earlier than before.
5. **Measure and roll out.** Pilot one workspace, compare its `workspace_interaction_metrics` against the baseline with the
   same query, then widen.
