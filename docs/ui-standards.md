# Betelgeze UI standards

Repeated interface elements use the primitives exported from `components/ui`, `components/panel`, `components/list`, and `components/detail`. New UI must not recreate them with page-local Tailwind classes.

## Design language

The workspace is flat and quiet. These rules come before any primitive below; a new screen that follows them needs very little else.

1. **No boxes around sections.** A section is a small grey `SectionHeading`, its content, and space. Use one hairline (`border-card-border`) where a divider is needed. Borders belong to inputs, tables and the rare `Card`.
2. **One small radius.** 6px for controls and chips, 8px for popups, dialogs and `Card`. Full circles only for avatars. Nothing is rounder.
3. **No shadow, glass or blur** except the shadow under a floating menu, dialog or drawer (`shadow-popup` on `--color-surface-popup`).
4. **Colour means state.** It lives in the Betelgeze diamond of a `Status` or stage, in a pill's tint, and in the one accent. Text beside a diamond is plain.
5. **One primary action per page.** `Button` `primary` (the accent) appears once; everything else is `secondary`, `ghost`, or inside a three-dot menu.
6. **One way into each thing.** Do not add a second button, link or panel that reaches something the sidebar, a tab or a row already reaches.
7. **Tables for records compared down columns, lists for records with their own facts, property rows for one record's fields.** Never cards for a collection.

Client-facing surfaces (`surface="light"`, onboarding and the client portal) are a different product face with agency branding. They keep their own colours and their rounder shape, and none of the changes described as "workspace" below apply to them.

## Design tokens

Dark-workspace surface, border, and text colours are named CSS custom properties declared in `app/globals.css`'s `@theme inline` block, each exposing a matching Tailwind utility (e.g. `--color-surface-1` → `bg-surface-1`). Every value names a colour already in use elsewhere in the app; adding a new one is a decision, not a convenience, and belongs in this table alongside its rationale.

| Token | Value | Use |
|---|---|---|
| `--color-surface-canvas` | `var(--background)` (`#0a0a0a`) | Page/body canvas |
| `--color-surface-1` | `var(--background)` | Kept for existing callers; the same as the canvas. The workspace has no raised fill |
| `--color-surface-hover` | `rgb(255 255 255 / 0.045)` | Hover wash for rows and quiet controls (`Button` ghost, list and table rows, sidebar rows) |
| `--color-surface-selected` | `rgb(255 255 255 / 0.075)` | The current row or chip: the sidebar's current destination, a selected `FilterRail` chip |
| `--color-surface-popup` | `#141414` | The one raised surface: floating menus, dialogs, drawers and the phone's sidebar drawer. Opaque; never paired with `backdrop-blur` |
| `--color-border-subtle` | `#171717` | A near-invisible solid divider |
| `--color-border-default` | `#262626` | Inputs at rest (the search field, the sidebar's find box) |
| `--color-border-strong` | `#404040` | Inputs and controls that need a firmer edge |
| `--color-card-border` | `rgb(255 255 255 / 0.08)` | **The workspace hairline**: section dividers, list and table rows, the tab strip's line, `Card`'s outline, popup edges, the sidebar's and the docked panel's edge |
| `--shadow-popup` | soft drop shadow | Floating surfaces only (`CenteredDialog`, `SideDrawer`, `SelectorDrawer`, `ListActionMenu`/`MobileCardActionSurface`, `ListCreatorBadge`'s tooltip, search results) |
| `--color-accent` / `--color-accent-hover` / `--color-accent-contrast` | `#6e9bf5` / `#86acf8` / `#0a0a0a` | The one accent: `Button` `primary` and keyboard focus rings on new controls. Never a status colour |
| `--color-text-primary` | `#f5f5f5` | Titles |
| `--color-text-secondary` | `#d4d4d4` | Body text |
| `--color-text-tertiary` | `#737373` | Meta/labels |
| `--color-text-disabled` | `#525252` | Disabled text |
| `--color-chart-*` | see `app/globals.css` | `TrendChart` only — its own namespace, not reused elsewhere |

There is no `--color-surface-glass` and no `--shadow-card`: the frosted, lifted surface they described is gone. Do not reintroduce `backdrop-blur` on workspace surfaces.

`components/ui/pill-styles.ts` (fixed RGB per pill tone), `components/ui/status-styles.ts` (the four `Status` tones), and the `--onboarding-*` variables used by every `surface="light"` primitive are intentionally **separate systems** and are not expressed through these tokens, even where a value happens to coincide (e.g. the pill-neutral tone's border colour is numerically the same as `--color-border-strong`). Do not refactor them to consume these tokens.

Radius is collapsed in `app/globals.css` (`@theme`, "Shape"), so every existing `rounded-*` class already follows the rule:

| Class | Workspace radius | Use |
|---|---|---|
| `rounded-md`, `rounded-lg` | 6px | Controls and chips: `Button`, inputs, `Selector`'s input surface, pills, `FilterRail` chips, sidebar rows |
| `rounded-xl`, `rounded-2xl`, `rounded-3xl` | 8px | Popups, dialogs, drawers and `Card` |
| `rounded-full` | circle | Avatars only |

A client-themed subtree restores the rounder steps on its own root (`onboardingThemeStyle` in `lib/onboarding/theme.ts`), so the portal, onboarding and their previews inside the workspace keep their shape.

## Workspace shell layers

Only on top-level BE app launch, before the shell arrives, `AppStartupScreen` shows a centred white Betelgeze diamond on `#171717`, using inline SVG and styles so it does not wait for assets. It disappears as soon as the shell is present and cannot reappear during navigation or retries. Client-facing loading uses the agency logo, never the BE diamond. Every panel has its own route-specific skeleton, shared between its route fallback and shell opening state. Tab loading stays inside the shell on a dark canvas; an iframe's document-load event alone must not reveal it before its app bridge is mounted.

In the Today layout from `lg` up there is no tab bar row: the work area, the client column and the docked Comms panel start directly under the top bar (`body[data-workspace-layout="today"]` rules in `app/globals.css`). The client column has no toggle there. Do not put a page title in shell chrome; the page header owns it.

Keep the shell stacking order explicit: tab content `30`, relationship context `35`, tab bar `40`, mobile sidebar dismiss surface `45`, sidebar `50`, the Today layout's phone bottom bar `52`, top bar and its dropdowns `55`, notices `60`, and dialogs `90` or higher. The top bar creates a stacking context, so increasing a dropdown's own z-index cannot lift it above a sibling sidebar. Keep the entire top bar above the sidebar so account and desktop/mobile search popups stay visible and clickable. Use `AnchoredPopup` for editors that must escape an iframe or clipping ancestor; loading overlays remain above all interactive surfaces. In the Today layout a folded sidebar rises to `56` only while it is hovered or focused and so covers the page.

In the Today layout from `md` up the top bar starts beside the sidebar, which carries the workspace's name. It holds, in order: the sidebar fold toggle and, from `lg`, the breadcrumb; back, forward, reload and search; at most three presence avatars (connected first) and a `+N` count; `Comms`; one `New` menu; the account menu. The breadcrumb says where the person is, as a full path: a destination's name alone (`Today`, `Clients`), `Clients / client` on a client's page, and `Clients / client / record` on a record that belongs to a client, where the first two parts are buttons back. Anywhere else the sections above the page come from its address (`lib/workspace-breadcrumb.ts`), for example `Settings / SignalHouse / +1 (817) 969-0523`, `Settings / Admin / OKRs / objective`, `Library / Assets / asset` and `Campaigns / campaign / text flow`; each part the person may open is a button back, and the last part is the page's own title. A record above the page whose address holds only its id is named by the page with `data-workspace-record-parent`, beside its `data-workspace-record-title`. Add a new nested route's sections there rather than writing a page-local breadcrumb. Below `lg` the strip under the top bar is that same breadcrumb, with the same buttons back at the strip's full 44px height; on a phone it is the way back up from a client or a record. Below `md` the top bar holds the workspace's mark and name, then a plus (the `New` menu), search, presence and the account menu; the plus and search are 40px-wide, 44px-high icon buttons with no outline. Do not add another always-visible control to the top bar without removing one. The top bar and strip have a hairline bottom edge and no shadow.

Top-bar mutation feedback uses short, bounded labels (`Saving…`, `Saved`, `Action failed`). Full error details stay in the originating form and the status tooltip/accessibility label; they must never expand the header or displace search, navigation, presence, or account controls.

In the tabbed layout the sidebar (`data-workspace-sidebar`) is a floating, inset box: 8px corners, 0.5rem from the left, below the top bar and above the bottom edge, on the popup surface (`--color-surface-popup`, `border-card-border`, `shadow-popup`). From `md` up it is always present and has two states: expanded (17rem, icon + label) and collapsed to a 4rem icon rail where only the labels are hidden (kept as `sr-only` text, with a `title` tooltip, and the Communications unread count moves to the icon's corner). `--workspace-sidebar-width` (18rem expanded, 5rem collapsed, including gutters) offsets the tab bar, tab panels and legacy `main` content. Below `md` it is a slide-in drawer that is fully hidden (`invisible`, `aria-hidden`) when closed. Its active/hover items use translucent white washes (`bg-white/[0.06]`, `--color-surface-hover`). Only transform/visibility (drawer) and the width/offset change (rail, matched with the 200ms content shift) transition.

### Phone bottom bar (Today layout)

Below `md` the Today layout has `PhoneBottomBar`: a 3.5rem bar (plus the bottom safe area) on the page canvas with a hairline top edge (`border-card-border`), holding at most four equal items of a 20px icon over a `text-xs` label: **Today**, **Clients**, **Comms**, **More**. The current destination is `text-white font-semibold` with `aria-current="page"`; the others are `text-neutral-400`. Counts use `UnreadMessageCount` at the icon's corner. It hides while the on-screen keyboard is up or a phone conversation is open, and the work area always ends where it begins (`--workspace-bottom-bar`); never float it over content.

- **An item opens the destination it names, as a page.** Clients is the Clients page and stays current on a client's own page; pressing it there returns to the list. No item opens a panel of other things.
- **More** is the one exception and says so: it holds the destinations the bar has no item for (Library, Staff, Settings; Onboarding and Client Connections for someone who cannot open Clients) and, under a hairline, Back and Forward for the destination in front. It is a menu on the popup surface, 15rem wide, that rises from the More item at the right with `betelgeze-popup-enter`; rows are the sidebar's rows (`RailDestinationRow`, 48px here). It reports `aria-expanded`, reads as current while open or while one of its destinations is in front, and closes on a choice, a press anywhere else (a `bg-black/40` tint above the bar), Escape, or the window widening. The menu and its tint are children of the bar, so they are hidden whenever the bar is.
- There is no sidebar and no drawer on a phone. Do not put a destination anywhere but the bar and More, and do not put search or creation in More: they are in the top bar, where they are from `md` up.

### Sidebar (Today layout)

In the Today layout the sidebar is a full-height column of names, flush to the left edge with a hairline right edge and no box (`ClientRail`). From `md` up it is 15rem wide and the top bar starts beside it; `--workspace-sidebar-width` is 15rem, or 3.25rem when folded. It shows names from `lg` and starts folded between `md` and `lg`; the person's own choice with the top bar's toggle wins and is remembered per browser session under its own key. Below `md` there is no sidebar (`max-md:hidden`) and its list of clients is not read: the phone bottom bar holds the destinations and Clients is a page.

- Order, top to bottom: the workspace's 20px mark and name; **Today**; **Clients**; Library; Staff; Settings; then a small grey `Your clients` label, a find box from nine clients, and the person's clients. Communications appears after Clients only where the docked Comms panel is not offered. There is no More and nothing else: Onboarding and Client Connections are tabs on each client's page, and Admin and Onboarding Builder are reached from Settings. Someone who cannot open Clients keeps Onboarding and Client Connections as rows instead.
- Every row is one shape: a 20px mark and a label on one activation target, 32px high from `md` (`min-h-12` below, where the same row is used in the phone bar's More menu). Destinations use their 16px icon; a client's mark is a 5px-cornered square with two initials in `text-[10px] font-semibold`. The label is the person's name with the business after it in `text-xs text-neutral-500`, on one line, the business truncating first. Idle rows are `text-neutral-400`; hover uses `--color-surface-hover`; the current row uses `--color-surface-selected`, white text and, for a client, an inverted mark (`bg-neutral-100 text-neutral-950`) so it reads even when folded. A client stays current on every one of their pages and on any record of theirs. The Clients row ends with the number of clients, from the list the sidebar already read.
- Folded, labels are clipped but stay in the accessibility tree (`data-rail-label`), wide-only content such as the find box is removed (`data-rail-wide`), and the `Your clients` label becomes a hairline. With a mouse the folded sidebar widens to 15rem over the page on hover or keyboard focus, after 90ms, in 140ms; `--workspace-sidebar-width` does not change, so the page never moves. Reduced motion removes the transition. Never drive this from React state in the shell: it is CSS on `[data-client-rail][data-collapsed]`.
- The sidebar looks the same on every page: nothing opens, closes or reorders by itself. Do not add a second route to anything it already reaches, and do not add per-client badges or menus to rows.
- Loading shows four `LoadingPulse` squares; a failed read shows a short red line with Retry; a list cut at 60 says so and links to Clients.

## Panel loading

`PanelRouteLoading` is the presentation owner for panel opening, shared by `loading.tsx` and `WorkspaceTabOpeningState`. Use `components/panel/PanelLoading` for deferred sections of the same screen. Keep the shell, banner and any already resolved header outside section fallbacks.

- Use the actual `PanelTabHeader`, compact statistics, filter rails and List geometry. Show stable titles and descriptions immediately, and reserve the normal action slot without creating an enabled action. Collections share restrained neutral placeholders; asset/catalogue grids and OKR tables retain their distinct content shape.
- Loading tabs use the pure `PanelTabStrip` presentation, never the live `PanelTabs` navigation/prefetch owner. Until access is known, use neutral placeholders for optional Library destinations. Pending tabs use a neutral disabled surface, including the normally selected tab; they never inherit the finished white active-tab treatment. No pending control should invite interaction or make a request.
- Opening and deferred states must agree on layout. Reuse the same Onboarding rows/statistics and Activity chart placeholder between their route and section boundaries. A note detail uses a record fallback, not its parent collection fallback.
- Communications keeps its conversation layout and Settings keeps its identity/form layout. Loading presentation does not own chat reads, viewport position, message anchoring or composer behavior.
- Preserve warm content and existing cache ownership. Add no minimum loading duration, delayed reveal, extra request, timer, prefetch, transition on dimensions or whole-panel entrance animation. Replace placeholders as soon as their content is ready. A cold native read uses its route skeleton alone; the compact refresh indicator appears only when refreshing usable content or on an explicit pull. Background refresh and writes retain their existing scoped owners and recovery semantics.
- Decorative marks are hidden from assistive technology and use reduced-motion-aware animation. Label the pending region; avoid a live announcement on every skeleton row. Never present an empty result or a saved/completed claim while still waiting.
- When changing a panel's structure, update its loading definition in the same change. Validate cold opening and section replacement at narrow mobile and desktop widths in both Chromium and WebKit; synthetic fixtures do not establish production latency or physical-device behavior.

## Offline recovery

The online workspace retains its existing layout and network loading paths. `WorkspaceOfflineStatus` uses the shared compact `Status` mark and appears only when offline or messages need recovery; it links to saved chats. Sidebar destinations requiring a server are dimmed while offline, while loaded screens and chat composition remain available. Reconnection never reloads the active screen or interrupts typing.

`ChatOutboxStatus` identifies locally saved messages separately from server-confirmed delivery. Cancel is available before a request is dispatched, and after a definite rejection. An uncertain send retains its original request ID until reconciled. Failure must never clear a draft before either durable device storage or server confirmation succeeds.

The service worker's recovery document (`public/offline.html`) is deliberately independent of React, authenticated documents, and Next.js chunks. It is cached and opens explicitly from the loaded workspace when connectivity is lost. Top-level documents stay on the browser's native navigation path: the service worker must not call `respondWith()` for navigation requests, because controlled standalone launches can otherwise commit an empty document in WebKit. It uses native navigation and a native chat selector rather than a record list, and a simple message timeline. Other panel destinations are disabled. Its static styling follows the same neutral surfaces and restrained status colours; it does not define alternative application primitives. Cache only a bounded recent message history, identify when it was saved, and render messages as text. Attachments require connectivity. Clear saved chats, pending sends, and staff drafts on account change or logout.

## Popup motion

Every custom popup uses the shared opening motion on both mobile and desktop. Apply `betelgeze-popup-enter` to the visible menu, tooltip, field editor, or dialog surface: a `180ms` opacity/translateY/scale entrance (`4px` of upward travel, `0.97 → 1` scale) on the shared `cubic-bezier(0.22, 1, 0.36, 1)` ease, the same curve used by message-bubble entrance. `AnchoredPopup` applies this automatically once its initial position is measured; do not animate its children a second time.

- Animate the dialog card, not its full-screen backdrop. Backdrops appear immediately and remain stationary, as a plain translucent black tint. The `dialog`/`[role="dialog"][aria-modal="true"]` host element, `dialog::backdrop`, and workspace top bar/tab bar chrome must never carry `backdrop-filter`, in every visible or hidden phase — `app/globals.css` forces this with `backdrop-filter: none` on those exact selectors so a retained blur layer can never recompose over hidden chrome (this was a real rendering bug, not just a style rule). Do not remove or weaken that rule, and do not add `backdrop-filter` to any element it targets.
- Floating popup/dialog/drawer surfaces — `CenteredDialog`, `SideDrawer`, `SelectorDrawer`, `ListActionMenu`/`MobileCardActionSurface`, `ListCreatorBadge`'s tooltip — and the relationship context panel use the opaque popup face: `--color-surface-popup`, `border-card-border` and `shadow-popup`, at the 8px popup radius. No workspace surface uses `backdrop-blur` or `backdrop-saturate`; only opacity/transform move during open/close.
- Use `betelgeze-popup-fade` for full-screen previews, lightboxes, and viewport-filling client panels where movement would expose an edge or disturb fixed descendants. It is a `160ms` opacity-only fade on the same ease.
- Closing is immediate. Do not delay dismissal, navigation, focus restoration, or input behind an exit animation.
- Opening motion runs once when the surface appears, not when its contents load, resize, scroll, or update. Do not key an entire popup by changing form values or search results.
- Both shared classes disable animation for `prefers-reduced-motion: reduce`.
- Keep *animated* motion limited to opacity and transform. Do not animate dimensions, layout coordinates, blur, or shadow; do not add animation libraries, JavaScript frame loops, persistent `will-change`, or retained animation transforms. A static `backdrop-filter` on a frosted card (above) is a steady-state surface style, not motion, and is the one exception to "no blur" — it still must never be the thing a transition animates.
- Preserve portal ownership, viewport clamping, stacking levels, focus behaviour, and outside-click/Escape dismissal. Existing sliding navigation panels and loading indicators retain their separate behaviour; browser-native selects and confirmation prompts remain browser-controlled.
- A popup belongs to the view that opened it, even when its DOM is portalled into the parent shell. Release its backdrop when that view is hidden, removed, or navigated away. Retained drafts may remain mounted in a hidden, inert container; returning to a tab must not revive a dismissed or retired popup. A newer native modal owns Tab and Escape above a retained custom popup.

## Message action gestures

Message bubbles use `NativeMessageBubble` for action activation in client chats, team/direct chats, and the client portal. Desktop opens the action popup on right-click; touch opens it after a stationary `450ms` hold. A normal click or tap does not open message actions. Movement beyond `10px`, multiple touches, touch cancellation, release before the threshold, or unmount cancels a pending hold. A completed hold must not also trigger a reply/delete swipe or a synthetic click.

Preserve embedded links, buttons, audio/video controls, and scrolling. Keyboard users can open actions with Enter, Space, the context-menu key, or Shift+F10 while the bubble is focused. Popups use the shared opening motion above.

Message actions and reactions use `MessageActionPopup`, backed by `AnchoredPopup`. Center the popup above the right-click or long-press point, with a `6px` gap and `8px` viewport margins; near the top, place it below the point when that provides more space. Keyboard activation uses the bubble's top center. Translate the point into the parent shell for iframe chats, clamp to the visual viewport, and remeasure when content or viewport size changes. The custom emoji form participates in the popup layout so its full bounds are measured. Oversized menus wrap or scroll inside those bounds. Outside presses, Escape, navigation, and inactive tabs dismiss the popup.

In Client, Team and direct chats, workspace owners and admins can use the circled info action. Staff have no Message info option. The action opens a short `CenteredDialog` for the saved message. On phones its close control stays above one scrollable body. Put the sender, a brief excerpt and the message time first. List current participants other than the sender with their confirmed read status. Separate staff receipts from external delivery events, and show a delivery time only when recorded. A staff account cursor identifies the last message read through. Its timestamp belongs to that message and cannot supply an exact viewing time.

The chat list shows the latest message or newer reaction as its preview. Name the person who reacted and show the emoji. Use the target excerpt when it is the already available latest message. The time and list position follow the displayed activity. A typing indicator keeps its existing priority.

Native team/direct chats use one `Quote` action in the former Reply position, with the same reply-arrow icon and a tooltip explaining optional text selection. It immediately opens the normal reply composer and previews the whole message by default. For saved messages with text, `MessageQuoteSelection` observes selection in the original body and updates the preview live; no confirmation step replaces the composer. A selected passage is retained when focus moves to the draft; collapsing the selection inside the source returns to the whole message. Other messages and reactions dim and become inert while the source stays selectable. Native selection and its touch handles own the gesture; bubble holds, swipes, link activation, and checklist changes must not compete. Arrow keys move the selection caret, Shift extends it, and Escape cancels the reply. Client chats and the client portal retain ordinary Reply and do not offer quoting.

Quotes use the reply preview and composer preview with the selected passage in quotation marks. Persist the passage and its UTF-16 offsets in the visible formatted text, excluding formatting delimiters and list controls. Tapping a quote loads/reveals its original message and marks only the passage in `ChatMessageText`; ordinary replies retain the whole-message flash. An edited passage may relocate only when its match is unambiguous; a missing passage must never highlight unrelated text. A deleted original leaves the saved quote readable with navigation disabled. Quote snapshots follow native-message encryption and authorization.

## Team chat mentions

Typing `@` at the start of a word in an internal Team/direct composer opens `ComposerMentionPicker`, using `SelectorDrawer` and `SelectorOption`. Typing after `@` is the search; there is no second search field, category rail, section heading or preview card. Keep about four rows visible, with a short internally scrollable set of at most eight already available mixed suggestions: current conversation members with avatars, and permitted work items, assets and relationships with small type icons. This presentation limit does not expand server search or its four-record response. Keep rows at least 44px tall, retain composer focus on selection, and give the picker one scroll container constrained by the visible keyboard viewport. Contain the portalled picker's edge gestures locally so they cannot pan the surrounding page. Let native touch activation produce its click; prevent the option's `mousedown` focus default, not `pointerdown`, so WebKit can select without blurring the editor. Verify selection with browser-generated taps, including after scrolling. Use one short secondary detail only to distinguish names. Arrow keys move the selection; Enter or Tab inserts it; Escape dismisses it. Once a person starts selecting by keyboard or touch, a late result must not move another choice into that position.

Person mentions retain the existing stable user ID and bold `@Display Name` source. Record references store only their type and ID in the encrypted message body, saved drafts and queued sends; protected labels are resolved for the current viewer. References are atomic for editing and undo. Messages show compact inline names and type icons, without filled chips or cards. Tapping an available reference navigates directly through the existing workspace owner with no intermediate preview or automatic destination prefetch. Unavailable references are grey, non-interactive and expose no record title. Checking and failed lookups remain distinct from confirmed denial. Inbox, offline and quote snapshots use the generic word `Reference`; selecting a quote renders that same text so offsets remain stable and private labels do not enter snapshots.

Search runs only while the picker is open. Visible record references resolve in bounded, deduplicated batches without blocking chat or panel readiness. Client-facing conversations and portals do not offer record insertion. Only mentioned current Team participants other than the sender receive the existing mention-specific push wording, subject to existing notification permissions and active-chat suppression. Record references do not notify assignees, grant access or alter unread behaviour.

## Chat layout motion

Mobile staff Communications opens as a resident same-document panel (`NativeCommunicationsTab`). Its renderer remains stable through orientation/breakpoint changes so drafts, selection and loaded data are not discarded. Desktop-opened tabs and the client portal retain their existing renderer. Reuse the workspace navigation, account-scoped record cache, authenticated GETs and tab identity; hidden resident panels must not write the active URL, acquire focus, display floating menus or play gallery media.

`observeMobileWorkspaceViewport` is the sole mobile resident geometry owner. In layout-viewport coordinates the visual viewport supplies `offsetTop` (origin) and `height` (usable size). Header top is the origin; tabs follow the measured header; the panel follows both chrome rows and has height `visual height - header height - tabs height`. Never add the origin to the available height or independently accumulate a measured header correction. Reject invalid/zoom samples and retain the last usable layout. Focus/blur is intent, not a keyboard measurement. Apply valid current bounds directly; one event-triggered next-frame read accommodates metrics delivered after the event, without a polling or animation loop.

Inside this resident surface, `ChatMotionViewport` is plain flex layout and `ComposerFooter` takes its natural content height. No synthetic whole-chat transform, larger temporary layout, separate footer height animation or delayed final resize is permitted. The message observer remains the sole scroll owner: preserve the latest-message gap, retain history anchors relative to the pane bottom when its height changes, and yield scroll writes during a touch drag or momentum. Editor growth, reply and attachment trays participate in the same layout. Native selection, composition and internal draft scrolling remain available. A focused editor retains keyboard focus when its send button is tapped.

The legacy iframe/portal path continues to use `createComposerViewportController`, `ChatMotionViewport` and `ComposerFooter` with its prior timing/gesture contract. It is suspended whenever the mobile resident owner is active. Do not mix either owner's geometry or corrective transforms into the other. Legacy document-origin recovery remains guarded at rest; the mobile owner never writes document scroll positions.

A departing mode/tab cancels pending focus and message-hold gestures and hides its portal overlays. This does not discard its draft or alter the existing reading/notification policy. Read eligibility continues to require the exact active native tab, foreground attention and an actually visible, unobstructed newest saved message.

For acceptance cases, evidence limits and rollback, see [Communications layout contract](communications-layout-contract.md). Synthetic Chromium/WebKit tests are not physical iPhone/Android keyboard evidence.

## Chat message formatting

Composer touch containment must yield to a non-collapsed selection when the gesture starts in the focused editor or a native selection handle immediately around it. Check both touch start and movement (long press can select after contact), and preserve that gesture until release even if the selection handles cross. Selected text does not release containment on surrounding buttons, distant footer padding, or a separate sticker tray. Ordinary unselected drags at editor scroll boundaries still prevent page panning.

Client, team/direct, and portal message bodies use `ChatMessageText`. Supported inline syntax is `**bold**`, `__italic__`, `~~strikethrough~~`, and `##heading##` (slightly larger and bold). HTTP(S) links remain clickable and message HTML remains plain text. Message-content lists use semantic `ol`/`ul` elements, with `1. `, `- `, and `[ ] ` markers and two-space nesting. These are authored message content, not record collections covered by `List`.

Composers share `ChatComposerInput`, a CodeMirror text editor with live formatting. Only paired inline delimiters (`#`, `*`, `_`, `~`) are dimmed; list prefixes render as boxes, bullets, or full-color numbers with hanging indentation. Marker replacements preserve the underlying text and behave as one unit for cursor navigation and deletion. Use the editor’s selection renderer with its native-caret suppression so only one caret is painted. Keep native selection, composition, paste, undo/redo, responsive wrapping, and keyboard navigation intact. Programmatic draft replacement resets undo history so text from another conversation cannot be restored. The editor grows up to the existing four-line mobile/seven-line desktop area and then scrolls; viewport focus/blur remains shell-owned. Set font size and line height on the editor scroller itself: 16px/24px with 10px vertical padding on mobile, and 14px/20px with 8px padding from 1024px. The one-line content area is exactly 44px/36px tall, with the placeholder and typed line centered consistently. Do not add a separate taller editor minimum height or rely on a bare `&` rule nested in the editor theme’s media query.

Enter continues a list and increments numbered markers; new checkbox items are always unchecked. Enter on an empty item removes the marker and exits the list. Tab/Shift+Tab indent/outdent a list line by two spaces. Shift+Enter inserts a plain newline, and Enter outside a list retains send behavior. The send button remains available while composing lists.

Headers receive a small gap above when following a nonblank line, both while composing and in sent text; a heading at the beginning adds no extra top gap.

Sent checkbox items use `[ ]`/`[x]` and an accessible checkbox control. Markers stay beside the item’s first line; wrapped text aligns under the item text. Checkbox controls use `data-icon-button` and one line-height for their height, bypassing the mobile 44px ordinary-button minimum. Checking an item strikes through its text. Users with write access to a native chat, authorized staff in a client chat, and active relationship-scoped portal participants may toggle items. A dedicated action validates the stored checklist, changes only that marker, and uses a conditional encrypted-body update to preserve simultaneous changes. It does not grant general message editing rights or transmit an edit to SMS/WhatsApp. Activity records the actor, message, item line, and state without copying message text. Existing message subscriptions and portal refreshes distribute the saved state.

Checklist controls remain usable while saving. `createChecklistUpdates` projects each click immediately, serializes saves per message, and coalesces repeated clicks on an item to its latest requested state. A response must not erase later queued choices; the next request uses the last confirmed body. Marker-only refreshes cannot replace pending intent, while changed wording/line structure cancels old queued line numbers. Use `aria-busy` on the affected checkbox without disabling the entire message. Retry an uncertain acknowledgement once, with a 15-second timeout per request; confirmed failures restore the last known state and show an inline error. Accepted queued changes continue if the message unmounts. Workspace routes return the saved body and retain the older message envelope without requiring a second post-save reload; portal refreshes fence reads across the entire save. Preserve the existing write permissions and encrypted compare-and-swap boundary.

## Status

`Status` communicates operational state, health, or progress: a Betelgeze diamond followed by plain text. The diamond is the workspace's one piece of brand shape and the only coloured part: on the dark workspace the label is `text-neutral-200` for every tone, so a screen of statuses stays calm and the diamonds do the signalling.

Statuses have exactly four tones:

Use `surface="light"` on light client-facing surfaces such as onboarding. This keeps the same diamond and tone meanings with darker text and marks for readable contrast. The default remains the workspace's dark surface.

| Tone | Meaning | Typical examples |
| --- | --- | --- |
| `grey` | Not started, inactive, unknown, or neutral | Initialising, queued, disabled |
| `yellow` | Active, waiting, or needs attention | In progress, pending, warning |
| `green` | Genuinely successful or ready | Successful, completed, verified |
| `red` | Failed, blocked, cancelled, or unavailable | Failed, error, blocked |

Do not add blue, violet, or other status colours. A configured, managed, or pending integration is not green unless the real path has been verified.

```tsx
<Status label="Initialising" tone="grey" />
<Status label="In progress" tone="yellow" />
<Status label="Successful" tone="green" />
<Status label="Failed" tone="red" />
```

In space-constrained visualisations such as Gantt bars, use `compact` to show only the canonical status mark. The component retains the status label for assistive technology and hover disclosure; do not recreate a local dot, circle, or icon treatment.

```tsx
<Status label="Overdue" tone="red" compact />
```

### StatusStat

`StatusStat` is the compact numerical sibling of `Status`. It uses the same four tone meanings and typography, but a bold tabular number in the tone's colour takes the place of the Betelgeze diamond; its label is plain. Use it for small grouped state counts such as source-settings summaries; do not use a pill or a hand-built coloured count for this pattern.

```tsx
<StatusStat value={12} label="Enabled" tone="green" />
<StatusStat value={0} label="Disabled" tone="grey" />
<StatusStat value={8} label="Not mapped" tone="yellow" />
<StatusStat value={2} label="No config" tone="red" />
```

## RoundPill

`RoundPill` represents assigned or attached things: services, modules, categories, filters, or other compact metadata. It is a flat tag: a dark tinted face and pale text in the tone's colours, the workspace's 6px corner, and no border.

Pill colours are fixed RGB values rather than translucent utilities, so they remain identical on every surface. A pill uses a tone's Background and Text. Border remains in the palette for timeline bars (the relationship Gantt), which outline their fills; `mark` (in `pill-styles.ts`) is the saturated colour of a stage's diamond:

| Tone | Border | Background | Text |
| --- | --- | --- | --- |
| `emerald` | `#014E38` | `#051C16` | `#A4F5CF` |
| `sky` | `#01426B` | `#051B29` | `#B6E4FC` |
| `yellow` | `#8A7D00` | `#2B2A08` | `#FFF3A3` |
| `amber` | `#6D2D00` | `#281206` | `#FEE685` |
| `red` | `#720810` | `#28090A` | `#FFC9C9` |
| `violet` | `#440D89` | `#1D0C39` | `#DDD6FF` |
| `neutral` | `#404040` | `#171717` | `#D4D4D4` |

These values are the palette definition. Do not substitute nearby framework colour tokens or recreate them with opacity.

`yellow` is the canonical tone for `Test` labels across the platform. It retains the same near-black chromatic face as the rest of the palette, but keeps its red and green channels close so it reads as yellow rather than amber or brown. `amber` is warmer and more orange; retain it for labels that need that distinction rather than using it as a substitute for `Test`.

Use `Assignee` when the attached thing is a person assigned to something. Its default is an avatar followed by the person's plain name, with no pill chrome; do not assemble a separate profile-picture treatment for assignees. In space-constrained visualisations such as Gantt bars, use its `compact` avatar-only mode.

Assignee avatars and their profile buttons share explicit square dimensions: 16px beside a name, 18px in compact mode, 24px in medium compact mode, and 80px in large compact mode for a focused handoff portrait. Failed portrait images use the same person fallback without changing geometry. Profile buttons use `data-icon-button` to opt out of the ordinary mobile button minimum height. Keep the avatar centered beside the single-line, truncating name; interactive and read-only assignees must retain the same geometry on mobile and desktop.

```tsx
<RoundPill tone="emerald">Paid Social</RoundPill>
<RoundPill tone="sky">Reporting</RoundPill>
<Assignee name="Alex Morgan" avatarSrc={avatarUrl} />
<Assignee name="Alex Morgan" avatarSrc={avatarUrl} compact />
<Assignee name="Alex Morgan" avatarSrc={avatarUrl} compact compactSize="md" />
```

## SquarePill

`SquarePill` is the label treatment for categorical labels such as `Stuck` or `Test`. With one radius in the workspace it now has the same flat tag shape as `RoundPill` (`pillClass` in `pill-styles.ts`); the two names are kept because they say what the tag is for: `RoundPill` for an attached thing, `SquarePill` for a classification.

```tsx
<SquarePill tone="amber">Stuck</SquarePill>
<SquarePill tone="yellow">Test</SquarePill>
```

## RelationshipStage

`RelationshipStage` is reserved for relationship lifecycle stages, and `ServiceStage` for a service's stage. Both render `StageLabel`: a Betelgeze diamond in the stage's colour followed by the stage's plain name. The pointed-end pill is gone.

A stage says where a client is on the journey; a `Status` says how something is going. They share the diamond, so the stage palette is chosen never to borrow a status meaning (`relationshipStageMarks`): Lead and Completed/Lost neutral; Nurturing and Potential Client sky; Sold and legacy Invoiced violet; Onboarding and Onboarding Review amber; Fulfilment and Retention emerald. **Red is never a stage.** Pass the lifecycle phase itself so the component owns both its canonical wording and colour.

The relationship Gantt keeps its own categorical colours (`relationshipPhaseTones`, one distinct tone per parent stage, including red for Fulfilment); those are timeline colours and are not used for the label.

```tsx
<RelationshipStage phase="onboarding" />
<RelationshipStage phase="fulfilment" />
<ServiceStage stage="setup" />
```

Do not use a stage label for statuses, tests, warnings, modules, or arbitrary metadata.

## Shared rules

- Use sentence case; do not add uppercase tracking to ordinary pills or statuses.
- Pick pill colours by stable category. Status colours always retain the meanings above.
- Keep compact elements short. Put explanations in adjacent copy, a tooltip, or expanded detail.
- Extend a shared primitive when a new stable variant is required. Do not invent a one-off treatment in a page.
- When the design changes, update `components/ui`, this document, and existing uses together.
- A local exception must include a code comment explaining why the shared primitive cannot represent it.
- Use `Button` (`components/ui/Button.tsx`) for every actionable control instead of a page-local `<button>`/`<a>` with hand-rolled classes. Variants: `primary` (filled with the accent; **one per page**), `secondary` (a hairline outline), `ghost` (borderless), `destructive` (for a non-final destructive action — the final, irreversible delete control in a danger zone still uses `DetailDangerZone`'s own treatment, not this variant). Sizes: `sm` (28px from `sm` up) and `md` (32px, default); both keep the 44px touch height on phones. Pass `href` for a navigation control; it renders through the app's internal link component, or a plain external anchor when `external` is set.
- Use `Card` (`components/ui/Card.tsx`) only where content must read as one separate object: a hairline outline (`border-card-border`, 8px) on the canvas, with no fill and no shadow. Most sections need no box; use a `SectionHeading` and space instead of a page-local `rounded-xl/2xl border ... p-*` wrapper. `padding` is `none`/`sm` (default)/`md`/`lg`. It has no header slot — compose a heading above its children, not a prop.

## Selectors and compact choice drawers

`Selector` is the standard control for choosing one item from a compact list behind a chevron. `SelectorTrigger`, `SelectorDrawer`, and `SelectorOption` are its composable parts for multi-select or specialised editors. Use these instead of page-local dropdowns whenever the choices are records, people, providers, modes, or other named items that benefit from recognisable visual content. Native selects remain appropriate for dense numeric or browser-native choices such as date parts, billing intervals, and small configuration enums with no meaningful visual identity.

The trigger always shows the current value at the left and one small downward chevron at the right. It has three canonical surfaces: `field` is quiet and borderless inside `DetailField`; `input` is a 40px bordered form control; `compact` is the smaller bordered control used in list rows and settings. Do not add a second disclosure icon, an ellipsis, or a permanently visible list of choices beside it. Missing optional values use restrained neutral text such as `Choose person`; a valid selected value uses its canonical UI element.

Use `Selector surface="light"` (or `SelectorTrigger surface="light"`) for client-facing light surfaces. It changes the trigger text, border and hover colours while retaining the shared drawer and keyboard behavior.

`SelectorDrawer` is an anchored popup, not a screen-edge modal drawer. It uses the shared popup face — `--color-surface-popup`, `border-card-border`, `shadow-popup` — at the 8px popup radius, with a default width of 288px and a bounded internally scrolling list. Its header/footer dividers and selected/hover row use the same soft-hairline and translucent-wash language as `List` and the sidebar (`border-card-border`, `bg-white/[0.06]` for the selected row, `--color-surface-hover` on hover) so they stay visible on the popup surface. It opens directly above the pressed trigger through `AnchoredPopup`, keeping the standard 6px trigger gap and 8px visible-viewport margin. A selector near the top of the screen (in a page header) passes `allowBelow`: when there is more room below than above, it opens beneath the whole trigger instead of squeezing into the space above, as `ListActionMenu`'s `allowBelow` does. It portals above the shell and same-origin panel frames, recalculates while either element or the visual viewport moves, and dismisses on outside press, Escape, navigation, inactive tab, or selection. Never implement a selector as a page-local absolutely positioned menu.

Each option is one compact row: leading identity, one truncating label, an optional short secondary line, and a trailing check for the selected value. Rows are 40px minimum on desktop and inherit the platform 44px touch target on mobile. Hover, keyboard focus, and current selection use the neutral row highlight; colour is reserved for the identity element rather than a full bright row. Arrow keys wrap through choices, Home and End jump to the bounds, and Enter or Space chooses the focused row. Search appears when there are seven or more choices, filters existing in-memory data, and must not introduce a fetch for each keystroke. Keep titles and descriptions short; explanations that apply to the entire choice set belong in the drawer header.

```tsx
<Selector
    value={deliveryMode}
    options={deliveryOptions}
    onChange={setDeliveryMode}
    ariaLabel="Outbound delivery mode"
/>
```

### AssignmentSelector

`AssignmentSelector` is the only single-person assignment control. Its selected value and every person row use `Assignee`, including the standard circular avatar and RoundPill geometry. Use it for project managers, fulfilment people, owners, sellers when seller reassignment is supported, and operational responsibility. A read-only or system-fixed assignment is still rendered as `Assignee`, but has no chevron and does not imply that it can be changed. Do not render an editable person as plain text, a native select, initials in a square, or a locally assembled avatar row.

Assignment choice data comes from the page's already-authorised roster. Opening the drawer is instant and local; it must not trigger another member or avatar fetch. Larger rosters gain the standard in-drawer person search. Multi-person editors compose `SelectorDrawer` and `SelectorOption`: selected people receive checks, and any specialised role action such as `Make owner` is a separate trailing action rather than a nested control inside the person button.

```tsx
<AssignmentSelector
    value={managerId}
    people={eligibleManagers}
    onChange={setManagerId}
    ariaLabel="Client project manager"
    appearance="input"
/>
```

### CommunicationMethodSelector

`CommunicationMethodSelector` is the standard visually identified communication-method choice. It uses `CommunicationMethodLabel` and the shared circular marks: WhatsApp green with the WhatsApp handset, Twilio red with its four-dot mark, and neutral phone with a handset. The generic phone mark is for a direct call/contact action; it is not a message-delivery provider. Relationship messaging currently offers only the providers actually supported by delivery code: `meta_whatsapp` and `twilio_sms`.

Provider availability is expressed by disabling the unavailable option and a concise description such as `Use the saved WhatsApp number`. Do not silently invent a delivery channel, use text-only `WA` or `SMS` abbreviations, substitute unrelated brand marks, or copy provider SVGs into page files. The same selector and marks must be used in relationship details, POS, new-relationship creation, and future contact-method assignment flows.

```tsx
<CommunicationMethodSelector
    name="communication_primary_provider"
    value={provider}
    choices={communicationChoices}
    onChange={setProvider}
    appearance="input"
/>
```

## PanelTabHeader

`PanelTabHeader` is the canonical heading block for a workspace panel tab. It names the active tab and its primary content, not the wider panel that contains it.

```tsx
<PanelTabHeader
    title="Leads"
    description="Qualified owner-phone leads from the latest poll."
    actions={<NewPollButton />}
    tabs={<PanelTabs items={leadGenTabs} active="leads" ariaLabel="Lead Gen panel" />}
/>
```

- A panel home route uses the home tab or list name: `Work Queue`, never `Admin`; `Leads`, never `Lead Gen`.
- The description directly explains the active tab's content, ordering, or purpose. It must not summarize every capability in the parent panel. Begin with stable copy that identifies the list; a following sentence may adapt to the current list contents. Desktop descriptions occupy one visual line and truncate when necessary, so put the stable information first; mobile descriptions may wrap.
- When the panel contains multiple tabs, `PanelTabs` occupy a dedicated row immediately beneath the description and above `QuickStats`, filters, or tab content. Tabs are plain text on one hairline: the current tab is white, `font-medium`, with a 1.5px underline that sits on the line; the others are `text-neutral-400`. They scroll horizontally on mobile. `PanelSectionTabs` (local sections of one page) and a client page's tabs use the same strip (`panelTabStripClass`, `panelTabClass`). A tab is never a filled or outlined button.
- The title is `text-xl`, semibold and tightly tracked. The title-to-description gap is always `0.25rem` (`mt-1`). Do not reserve blank description lines or add a minimum height to the description slot.
- Optional primary actions occupy the header's right-hand action slot on desktop. The action row bottom-aligns with the actual bottom of the description line, not with an artificial header height.
- Put one principal action in this slot, such as `New Poll` or `Start new relationship`. Supplementary metadata may sit immediately before it, but the primary action remains the final, rightmost control.
- On mobile the action slot follows the description and uses the full available width without displacing the title or tab row.
- Do not place tab navigation beside the title, inside the action slot, below statistics, or in page-local wrappers with different spacing.
- A tab containing a list has exactly one page heading. Do not repeat the list name or add another explanatory list header between the panel tabs and the list.
- If a tab changes its principal content through a tab query such as Admin Work/OKRs, the heading and description change with the selected tab.

The standard vertical order is:

1. `PanelTabHeader`: title and description/action row, then `PanelTabs` when the panel has tabs.
2. `QuickStats` or another approved analytical summary.
3. One or more `FilterRail` rows.
4. The list itself.

Do not place filters above quick statistics when both are present.

Every immediate step in that order uses the same `1.25rem` (`mt-5`) top gap. Measure it from the actual bottom of the preceding element: the description and primary action share one bottom line, then tabs, stats, rails, or direct content begin from that line. Do not use page-local `mt-6`, reserved description height, spacer blocks, or margins that make one tab breathe differently from its siblings.

A list tab must not insert a page-specific summary, capacity note, explanatory paragraph, owner roll-up, or other bespoke information block between these standard elements. Put stable explanatory copy in the tab description, append genuinely useful dynamic context to that description, express a compact measurement through `QuickStats`, or omit it. Transactional errors and actionable warnings use the platform's approved notice treatment and are not list summaries.

## QuickStats

`QuickStats` is the canonical compact summary strip above a list. The Polls tab is the visual reference. It communicates a small set of immediately useful counts or short measurements; it is not a filter and its boxes are not individually clickable.

```tsx
<QuickStats items={[
    { label: "Running", value: runningCount },
    { label: "History", value: pollCount },
    { label: "Source checks", value: checkCount, hideOnMobile: true },
    { label: "Raw returned", value: rawCount },
]} />
```

- Use `surface="light"` in a themed client portal; dark remains the workspace default. The light treatment keeps its bordered strip and boxes.
- Use three visible statistics on mobile. A fourth lower-priority statistic may set `hideOnMobile` and return from `sm` upward.
- In the workspace the statistics are plain label-over-value pairs on the canvas: three columns on mobile, a left-aligned row with wide gaps from `sm`. No boxes, fills, dividers or shadows.
- Labels are short neutral text; values are prominent, tabular, and limited to one line.
- Prefer current list facts such as actionable count, reserved time, open failures, or poll results. Do not fill the strip with decorative totals.
- Capacity and forecast information belongs here when it can be expressed compactly, for example `Capacity — 10h late`; do not repeat it in a prose block beneath the filters.
- `QuickStats` summarizes the currently meaningful list scope. Filtering may update the values when that makes the summary more truthful.
- Use `StatusStat` for small inline status counts inside a settings or status context; use `QuickStats` for the top-of-list summary strip.

## FilterRail

`FilterRail` is the canonical list-filtering mechanic. Its appearance and behaviour come from the Relationships lifecycle rail.

```tsx
<FilterRail ariaLabel="Filter relationships by lifecycle stage">
    <FilterRailLink href={allHref} selected={!phase}>All <FilterRailCount>{allCount}</FilterRailCount></FilterRailLink>
    <FilterRailLink href={leadHref} selected={phase === "lead"}>Lead <FilterRailCount>{leadCount}</FilterRailCount></FilterRailLink>
</FilterRail>
```

- Each rail represents one filtering dimension. Use a second rail with `spacing="tight"` when a list genuinely needs another dimension, such as Maintenance state plus category.
- In the workspace an option is a quiet chip: `text-neutral-400` at rest, a `--color-surface-hover` wash on hover, and when selected a `--color-surface-selected` wash with white text. The rail has no border above or below. A filter never looks like a tab: tabs are underlined, filters are washed chips. Light client-facing rails keep their underline.
- Counts sit beside labels in subdued tabular text and should reflect the other currently selected filter dimensions.
- Prefer `FilterRailLink` and URL-backed query parameters so filters survive refresh, back/forward navigation, sharing, and tab restoration.
- When the complete candidate collection is already present in the page, add `instant` to `FilterRailLink` and render records through `InstantFilterResults`. This keeps the URL authoritative while applying the visible change locally instead of rerunning the server page. Keep paginated, permission-dependent, or data-dependent filters server-backed.
- Use `FilterRailButton` only for local interactive state that cannot reasonably be URL-backed, such as the live Work Queue's Business/My work view.
- Independently fetched panels in the client portal may retain their local filter state through `FilterRailButton`. Use `FilterRail surface="light"` for the same underline mechanic with theme-coloured selection, readable muted text, and 44px targets; the workspace default remains dark.
- Client portals use the same light `FilterRailButton` treatment in their top-bar navigation: Results, Files, then the existing Chat action. Results contains appointments with relationship-scoped GHL reporting and a Google Ads connection placeholder in a right-hand column; on smaller screens the connection boxes stack below appointments. Use the existing `PortalSection` treatment for these task areas. GHL uses a light `Status`, a light `QuickStats` strip for open/won/lost opportunities, and plain count text for contacts and total opportunities. Only real connected metrics are displayed; connected results identify the GHL sub-account, scope, and last successful refresh. Keep the provider connection heading visible in phone landscape. Keep both content panels mounted when switching so filters, scroll positions, and uploads survive. The top bar uses a labelled `nav` with the light rail group styling, without the list-filter rail's outer spacing or divider.
- Rails never wrap. They scroll horizontally on mobile while preserving option order.
- Do not recreate filter chips, segmented boxes, dropdowns, or page-local category chips when the available choices fit a rail. A table's saved views are a `FilterRail` (see Table).
- When `QuickStats` and `FilterRail` are both present, every stats block comes first and the first rail follows beneath it.

## List

Account Security device controls are a settings form: use wide, rounded device cards, one column on phones and two on desktop, with a fixed 44px icon container, platform/browser, last-seen time and a notification setting. Use `NotificationSwitch` for both current and remote devices. Its 44px hit target contains a 48×28px track and centered circular thumb; disabled controls remain visible with reduced opacity. Only the current device is editable. The account profile uses its explicitly requested centered avatar/name/username header and a box-less three-dot `AnchoredPopup` trigger. Workspace memberships retain `List`.

Client-facing collections use `List surface="light"`. This retains the same two-row structure, borders, and interactions with the onboarding theme's surface and text colours. The surface propagates to its shared row/title primitives. Client-facing detail panels likewise use `DetailFields surface="light"` and `Status surface="light"`; workspace defaults remain dark. Use `DetailFields columns={1}` in narrow side panels so fields do not split into two columns at desktop viewport widths.

The client portal has one vertical scroll owner beneath its sticky top bar. The greeting, active destination, complete cards, and footer move together; appointments, calendars, fulfilment, advertising reports, provider cards, and file history must not create nested page-height scrollers. Preserve a separate scroll position for each top-bar destination so switching views and returning restores that view naturally. Files remains a separate top-bar destination on every screen size, and mounted uploads continue when another destination is selected.

Chat is deliberately outside that page-scrolling contract. It remains a fixed right-side panel on desktop and a fixed fullscreen panel on mobile, with only its message pane scrolling and its composer following the visual viewport. Appointment details use the same fixed overlay shell and may scroll within their own detail body. Opening either overlay keeps the background page inert and retains its current scroll position for return.

Inside an already bordered dashboard section, use `List embedded` to retain its consolidated collection and row dividers without a second rounded perimeter. Simple client-facing lists use `ListPrimaryAction` in `ListTrailing` for a single clearly labelled action, such as `Details` or `Download`, visible on desktop and mobile. Their titles also activate that destination directly; do not cover these actions with `MobileListActionSurface` or require an overflow menu for the only operation. Keep internal record IDs out of client-facing lists and prioritise the appointment time or file size and upload date instead. Staff lists retain their audit IDs and existing mobile action menus.

`List` is the canonical presentation for a collection of comparable records that people need to scan, open, and act on. Leads, polls, and relationships are the reference implementations. A list is not a gallery, settings form, navigation rail, timeline, disclosure log, or nested planning structure such as OKRs.

### Anatomy

Use the primitives in `components/list`:

```tsx
<List ariaLabel="Polls">
    <ListItem>
        <MobileListActionSurface actions={actions}>
            <ListPrimaryRow>
                <ListTitle href={itemHref}>Item name</ListTitle>
                {/* categorical labels */}
                <Status label="In progress" tone="yellow" className="ml-auto" />
            </ListPrimaryRow>
            <ListSecondaryRow>
                {/* flexible domain metadata */}
                <ListTrailing>
                    {/* ID, time, creator, desktop actions */}
                </ListTrailing>
            </ListSecondaryRow>
        </MobileListActionSurface>
    </ListItem>
</List>
```

- `List` owns the collection: in the workspace, rows on the canvas between a top and a bottom hairline, with no perimeter, fill, radius or shadow. It extends 0.5rem past its container on each side (`-mx-2`) so the hover wash has room and row text lines up with the heading above; `embedded` lists inside a bordered section do not. The light client-facing list keeps its rounded, lifted box.
- `ListItem` owns the hairline between records (`--color-card-border`) and the hover wash (`--color-surface-hover`). Do not wrap every item in its own card.
- `ListPrimaryRow` is the identity and state line. In the workspace it has no tint and no divider beneath it: the two rows of a record read as one two-line entry.
- `ListSecondaryRow` is the supporting-information line, `text-[13px]`. It is always one line and never wraps.
- `ListTitle` is the primary identity, always placed first and given the flexible width: `text-sm font-medium`. Link it whenever the record has a canonical destination. It truncates rather than displacing state or actions.
- `ListTrailing` is the stable audit/action cluster at the end of the supporting row.
- `ListRow` is a one-line record for a short list inside a page section (a client's open work, their services): the title, quiet supporting text, and whatever trails, 40px high. Use it instead of the two rows when a record has only a title and a status to show.

### Information order

The primary row follows this order:

1. Primary item name on the left.
2. Stable categorical labels immediately after the name, such as `Test`, `Manual`, or `RelationshipStage`.
3. Exactly one operational `Status` aligned to the right. A compact companion such as poll duration may sit beside it.

The secondary row follows this order:

1. Domain-specific supporting information in descending importance.
2. Measurements, contact routes, source information, or assigned-item pills where relevant.
3. `ListTrailing`, ordered as short ID, relevant relative time, creator, then overflow actions.

The meaning of the time may vary—created, updated, or latest activity—but its position and subdued treatment do not. Use the creator tooltip to disclose whether an item was created or added and its exact timestamp.

### Content and density

- Lists are two lines per record at every breakpoint: identity and state, then supporting facts. When every record has the same facts and people compare them down the page, use `Table` instead of forcing columns onto a list.
- Keep the primary row calm. It contains identity, categorical labels, and one operational status—not general metadata.
- The secondary row is flexible rather than column-prescriptive. Omit unavailable fields cleanly; do not render empty column placeholders.
- Use `text-[13px]` and neutral supporting colours. `text-sm font-medium` is the primary name.
- Use the shared `Status`, pill, stage, creator, and action components. Do not recreate their appearance locally.
- Use short, scannable values. Longer explanation belongs on the detail page or in an intentionally designed preview field.
- Keep one obvious primary destination and move secondary operations into `ListActionMenu`.

### Responsive behaviour

- Preserve the same two semantic rows at every breakpoint.
- Each semantic row is exactly one visual line high. Neither text nor a UI element may wrap beneath another item inside that row; a two-line primary or secondary band is not permitted.
- The title receives flexible space and truncates first. Primary labels, stages, and statuses are single-line, non-wrapping elements.
- On the secondary row, preserve the most important domain value on mobile and progressively reveal lower-priority values at `sm`, `md`, `lg`, and `xl`. Do not attempt to retain every desktop field by wrapping it.
- Mobile priority is: the short ID, one useful non-sensitive core measurement where appropriate, then the relative time and creator. The short ID is always visible. Secondary descriptive metadata, locations, and assigned-item pills appear only when the available breakpoint can accommodate them on the same line.
- Relationship phone numbers, WhatsApp numbers, and email addresses are never shown in the mobile list. They return at their documented wider breakpoints and remain available as copy actions in the mobile action popup.
- Assigned services use `MobileAssignedServices` below `sm`: show the first unique service as an emerald `RoundPill`, followed by a plain `+N` count when more unique services are assigned. Never render a second service pill on the mobile row. When none are assigned, show `No assigned services` in neutral supporting text rather than leaving an unexplained gap.
- Mobile and desktop service renderers must be mutually exclusive. Put responsive `hidden`/display classes on a wrapper around desktop pills, never directly on `RoundPill`; the primitive owns `inline-flex`, so using it as the responsive switch can leak desktop pills into the mobile row and displace `ListTrailing`.
- Truncation is for flexible text values such as names, phone numbers, email addresses, and locations. Fixed semantic controls—`Status`, `RelationshipStage`, pills, creator, and actions—must remain intact rather than compressing or splitting.
- When several values share a band, order them by importance so overflow removes the least important information first. Do not use horizontal scrolling to expose ordinary list metadata.
- The outer list remains one consolidated collection on mobile and desktop; do not switch between separate cards and a table at an arbitrary breakpoint.
- Mobile rows use slightly tighter vertical padding than desktop rows. Preserve the shared `py-2 sm:py-2.5` rhythm rather than overriding row height per feature.

In the workspace there is one divider: the `--color-card-border` hairline between records. The light client-facing list keeps its fainter line between a record's two bands.

### Interaction and exceptional state

- Every `ListItem` receives the shared subtle hover background so the active record is easy to track across a wide row.
- On mobile, `MobileListActionSurface` makes the entire item one accessible action target. Tapping anywhere opens the item's action popup; it does not navigate immediately. The canonical `Open …` action is first, followed by secondary and destructive actions.
- The three-dot `ListActionMenu` is hidden on mobile. From `sm` upward, the action surface disappears, the linked title is the default navigation affordance, and the three-dot menu is restored as the final element.
- List action popups use `AnchoredPopup`. They open directly above the pressed three-dot button or mobile action surface with a `6px` gap, align to its trailing edge, and stay at least `8px` inside the visible viewport. If vertical space is limited, the popup scrolls internally instead of crossing the top edge. They portal into the highest same-origin document with the platform popup stack level so list shells, sticky rows, and iframe boundaries cannot cover them.
- Three-dot action menus (`ListActionMenu`, `MobileCardActionSurface`, the account profile's three-dot trigger) pass `AnchoredPopup`'s `dismissOnScroll`: the menu closes the instant the page scrolls under it instead of chasing the trigger. Resize and visual-viewport changes still reposition it as usual. Other `AnchoredPopup` consumers (`SelectorDrawer`, field popups, message actions) keep the default follow-on-scroll behaviour, since those stay open through longer interactions where tracking the anchor matters more than closing early.
- `ListActionMenu` takes a `trigger` (with `triggerClassName`) for a menu of commands that is not one record's actions, such as the Today top bar's `New`: a bordered 36px control with a plus mark and a one-word label. A labelled trigger also sets `AnchoredPopup`'s `clearTrigger`, so when the menu has to flip below (with `allowBelow`) it opens beneath the whole trigger and never covers its label. Three-dot menus keep their existing position.
- A popup closes after choosing an action, pressing its trigger again, clicking outside it, pressing Escape, navigating its owning frame, or switching away from its owning workspace tab. A parent-shell portal must never outlive the tab that opened it.
- Do not create page-local absolute dropdowns, below-first menus, or fixed coordinates for list actions. `AnchoredPopup` owns repositioning on scrolling, resizing, mobile visual-viewport changes, and trigger/content size changes.
- `ListActionMenu` takes an `allowBelow` escape hatch for a trigger that sits flush against a fixed top edge with no room above it at all (e.g. a sticky mobile chat header), such as `CommunicationsWorkspace`'s "Reengagement actions" menu. It still opens above whenever there is enough room; it only flips below when the trigger has less room above than the menu needs and strictly more room below. Leave every other three-dot trigger on its default (opens above, scrolls internally when tight) — this is not a general substitute for that contract.
- Destructive operations remain inside the action popup and keep their confirmation behaviour at every breakpoint.
- Creator avatars in lists use the stable, versioned `/api/profile-avatars/[username]` rendition rather than direct signed upload URLs. This keeps the displayed file small and cacheable across tab openings; do not restore per-render signed URLs in list implementations.
- A genuine failed or critical record may add a very faint semantic wash to `ListItem`, but this must not replace its `Status` or alter the standard geometry.

### Compact companion lists

A shell companion column (the Today page's side sections, 21rem wide) cannot hold the two-band row. Its records use `ListCompactItem`
inside `List flush` (`flush` drops the list's top margin when a section heading sits directly above it):

- The whole record is one activation target. It never contains a second control, so use plain text rather than an
  interactive `Assignee`.
- Line one is meta: exactly one `Status` on the left and one short measurement on the right (waiting time or effort).
  Line two is the title, `text-sm font-medium`, at most two lines. Line three is one non-wrapping supporting line, with
  the client first and a deadline right-aligned; a passed deadline uses the red status text colour.
- The record open in the work area sets `current`: `aria-current="page"`, the `bg-white/[0.06]` wash and a 2px inset
  marker in `--color-text-primary` on the leading edge. Hover uses `--color-surface-hover`.
- Small text in this row is `text-neutral-400`, not the tertiary token, so 12px text keeps its contrast on the surface.
- Loading shows three placeholder records with `LoadingPulse`; empty states use a green `Status` in the same surface.

This variant is for companion columns only. Panel collections keep the two-band anatomy, and a companion list never
gains per-row menus, pills or secondary actions.

### Table

`Table` (`components/list/Table.tsx`: `Table`, `TableHead`, `TableHeading`, `TableBody`, `TableRow`, `TableCell`, `TableEmpty`) is for a collection whose records share the same facts and are compared down the columns. Clients is the reference.

- One line per record, 40px high, `text-[13px]`, with a hairline under the column labels and under every row. No perimeter, fill, zebra or shadow. Like `List`, it extends 0.5rem past its container on each side.
- Column labels are `text-xs text-neutral-500`, sentence case. Numbers are right-aligned and tabular (`numeric`).
- The first column is the record's identity (`primary`): a 20px mark where the record has one, the name as a real link marked `data-table-open`, and one quiet secondary identity after it. Pressing anywhere else on the row follows that same link; a control inside a row keeps its own behaviour. There is no per-row menu.
- Other cells are plain grey text, a stage or `Status`, or an `Assignee`. A missing value is a dimmed word (`Unassigned`, `None`) or an en dash, never an empty cell.
- Hide lower-priority columns as the page narrows (`max-lg:hidden`, `max-md:hidden`, `max-sm:hidden` on both the heading and the cell). The table scrolls sideways inside its own wrapper only as a last resort.
- On a phone (below `sm`) a table is a list: no column headings, 56px rows, and two columns. The identity cell takes the width with a 28px mark and two lines, the name in `text-sm` and beneath it a `text-xs text-neutral-500` line that carries what the hidden columns said (Clients: the business and `n open`); the stage stays at the right. A name is never truncated to make room for a number.
- Saved views sit directly above it in one `FilterRail`: each is one question about the same rows, answered from data the page already holds, with its count. A thin divider may separate two kinds of view in the same rail.
- An empty view shows `TableEmpty`: one quiet line saying so and how to widen it.

On the Today page the person's own queue is the main column and always comes first; `TodaySide` sits beside it from a
56rem work area and below it when narrower. Each side section's heading is its disclosure control (title, optional
count, chevron) and nothing else. Needs attention shows at most four rows and merges identical items (same kind, title
and client) into one row whose supporting line ends with the count (`3 the same`); a merged row opens the full list
rather than one record. The Team queue starts closed. A team-wide list must never push the queue below the fold.

### Reference mappings

- Lead: owner and company; callability status; phone, source, industry, location, score; ID, created time, Betelgeze creator, actions.
- Poll: source summary; manual/automated label; poll status and duration; pipeline counts; ID, created time, creator, actions.
- Relationship: person and business; Test and lifecycle labels; work status; role, contact routes, location and assigned services; ID, updated time, creator, actions.
- Onboarding: person and business; Test/Stuck labels and onboarding status; step/submission/file counts and assigned services/modules; relationship ID, latest activity, creator, actions.
- Fulfilment: work-item title and operational status; attached relationship and concise work context; work-item ID, relevant time, creator, actions.
- Work Item: task title, Key task label, lifecycle stage and operational status; priority or concise description; work-item ID, relevant time, creator, actions. `components/list/work-item-presentation.ts` is the shared label/tone map for work-item statuses; list and detail views must use it together.
- Communication: person and business, channel label and latest-message status; one-line message preview and direction; relationship ID, latest-message time, actions.
- Appointment Setting: lead name and draft/submitted status; appointment time, meeting type and delivery feedback; appointment ID, updated time and actions. Use the shared List with Drafts, Upcoming and Past filters. Opening a record reveals its compact inline editor or submitted details below the two list bands; the editor is outside the mobile action surface. Client-configured fields belong in the editor, not additional scrolling columns. Keep appointment submission and notification delivery distinct, and keep an actively opened appointment visible after submission until the setter closes it or changes views.
- Admin Work Queue: work-item title and Admin work kind; queue priority status; concise queue rationale, effort, forecast and priority source; work-item ID, latest update, execution-owner assignee, actions.
- Maintenance: coded failure title, severity and Admin labels, work-item status; category, priority, occurrence count and first occurrence; work-item ID, latest occurrence, assignee, source and work-item actions.
- Activity: recorded event summary and category, truthful event-level status; event key, compact metadata and attached entity; event ID, occurrence time, actor or Betelgeze automation avatar, source and copy actions.

When a new list cannot fit this anatomy, first determine whether it is actually a list. Do not extend the standard merely to make galleries, timelines, settings rows, evidence disclosures, or nested planning structures resemble one.

The Assets gallery remains a gallery even though it shares the Library panel header, tabs, and `QuickStats` with Work Items. OKRs remain a nested planning workspace. Settings/source rows and onboarding-builder records remain configuration or authoring controls. None should be forced into `List` merely because they contain repeated records.

## Detail pages

A detail page is the canonical destination for one durable record. Relationship, onboarding, fulfilment, work-item, asset, poll, and activity-event detail routes share one visual sequence even though their content differs:

1. Mandatory `DetailPageHeader`.
2. Optional `DetailFields` when the record has attributes worth inspecting or editing.
3. Record-specific content such as a Gantt chart, onboarding timeline, asset preview, poll funnel, updates, or diagnostics.
4. Shared `AttachmentsBlock` when files or media are linked to the record.
5. Mandatory `DetailDangerZone` at the bottom of the primary content column for records that can participate in the shared archive lifecycle.

The record-specific middle remains flexible. The header, fields, and destructive-action anatomy do not.

### Progressive detail loading

- Start independent record queries together. Progressive rendering must not introduce an artificial header-then-fields-then-content request waterfall.
- During route navigation, retain a known record identity in `DetailPageHeader` when available and place `DetailFieldsLoading` directly beneath it. If no identity is known yet, show the compact opening label rather than a full-page generic skeleton.
- In the resolved route, keep the real `DetailPageHeader` outside the data boundaries. Give `DetailFields` the first meaningful `Suspense` boundary, followed by a separate boundary for record-specific content.
- Use `DetailContentLoading` for a heavier section such as a Gantt or onboarding timeline. The fallback identifies the pending section and reserves a modest amount of space; it must not imitate the entire final page or pulse every row.
- Each boundary reveals once. Do not replace already-resolved fields with a second intermediate state, and do not refetch shared data for a later boundary; create and share one promise instead.
- Keep `DetailDangerZone` last. A static danger zone does not need an artificial delay merely to make it appear later, but it must never block the header or fields from streaming.

### DetailPageHeader

```tsx
<DetailPageHeader
    category="Relationship"
    reference={shortId(relationship.id)}
    title={relationship.primary_person_name}
    subtitle={relationship.business_name ?? "No company saved"}
    labels={<SquarePill tone="yellow">Test</SquarePill>}
    facts={[{ label: "assets", value: 4 }]}
    updated="5hr"
/>
```

- The first line always identifies the record category and short ID in subdued monospaced text: `Relationship 69e381e`, `Poll e154d7a`, or `Asset c92f810`.
- String record names also supply the automatic workspace tab label. Relationship and work-item tabs use the name; onboarding, fulfilment, and appointment-setting details append their section. Communications tabs use `Chat · Name` for the active client, direct, or team chat, and `Communications` when none is selected. Explicit custom tab names take precedence.
- The record name is always `text-xl`, semibold, and tightly tracked (`text-2xl` on light client-facing surfaces). Do not use a different title scale for a more complicated page.
- An optional subtitle gives one stable secondary identity, such as company, event key, or source context. It is not a description of the whole panel.
- The right-hand metadata rail is bottom-aligned with the identity block. Its order is key categorical labels, up to two short numerical facts, then `Updated …` as the final item.
- Header labels are reserved for meaningful classification or exception labels such as `Test`, `Stuck`, an asset kind, a manual poll, or a relationship lifecycle stage when that stage is not already obvious from the page. Use the shared `SquarePill` or `RelationshipStage`; do not hand-build a badge.
- Operational `Status` never appears in `DetailPageHeader`. It belongs in one `DetailField`, which is the page's canonical overall-status location. Do not repeat that same overall status in a content-block heading.
- Facts are optional, limited to two, and read value first (`2 assets`, `1m 42s duration`). Prefer facts that are not stated again below. If no unrepeated metric is useful, show only labels and `Updated …` rather than filling the rail for symmetry.
- Do not promote field values such as progress, trigger, source, or status into the header merely because there is room.
- On narrow screens the metadata rail moves below the identity, wraps between whole elements, and never splits a pill or status.
- A record whose name is edited on its own page (a text flow) passes a quiet input as `title`, with the title's typography and a border only on hover and focus, and wraps the page in `data-workspace-record-title` so the tab keeps its name. Its tools that must stay in reach (on/off, save state, test) sit in one sticky bar under the header.
- The header owns its hairline (`border-card-border`), `pb-4`, and internal `gap-3`. A page must not wrap it in a second card, add another record title, or override its typography and spacing.
- Use `surface="light"` for client-facing record summaries; it preserves the same header geometry with readable light-surface text and dividers.

In the Today layout, native panels hide the reference line and `Updated …` and the icon beside each `DetailField` label (`body[data-workspace-layout="today"]` rules in `app/globals.css`); the record reference stays available as the title's tooltip. The components still render them, so the tabbed layout, framed pages and client-facing summaries are unchanged. Do not remove them from the components.

Autosaving text fields (`WorkItemTextField`) say nothing at rest. The status line speaks only for an unsaved change, a save in flight, a just-confirmed save, a draft needing review or a failure, and keeps its height reserved so it never shifts the page. Do not add an idle "saves automatically" note to a field.

In the Today layout a relationship's page is the client's page and has its own header and tabs instead of `DetailPageHeader`; see "Client page" below.

`DetailPageHeader` is distinct from `PanelTabHeader`: a panel-tab header names a workspace view or collection, while a detail header identifies one record. A detail route nested under a panel may retain the panel's shared tab navigation above it, but must not use a second panel heading as the record header.

### DetailFields

```tsx
<DetailFields>
    <DetailField label="Status" icon="status">
        <Status label="To do" tone="grey" />
    </DetailField>
    <DetailField label="Assigned to" icon="user" className="lg:border-l lg:pl-8">
        <Assignee name="Alex Morgan" avatarSrc={avatarUrl} />
    </DetailField>
</DetailFields>
```

- The fields block has the same background as the page and no outer border, rounded card, heading, or inset panel.
- It starts exactly `1.25rem` (`mt-5`) below the header and uses one column on mobile and two columns from `lg` upward.
- Every `DetailField` is a plain property row: a grey label, a readable value, `min-h-9` and `py-1.5`, with no icon and no divider in the workspace. Light client-facing fields keep their icon and `border-black/10` divider. The `icon` prop still names the kind of value for those surfaces.
- Single-line field labels and values share their first baseline. Use `DetailField multiline` for editable multiline text so the label aligns with the first line rather than the bottom of the control.
- Editable descriptions and notes use `AutoGrowTextarea`; it has no manual resize handle and expands vertically as lines are entered. On light surfaces, field icons describe the value rather than merely decorating the row.
- Desktop rows use a fixed `9rem` label track; mobile uses `8rem`. Values take the remaining width and may contain text, inputs, selectors, shared pills, `Status`, `Assignee`, or a popup trigger.
- The second desktop column adds `border-l border-neutral-900 pl-8`. A full-width field uses `lg:col-span-2`. The page supplies only these placement classes; it must not restyle the row.
- Editable values remain visually quiet on the page surface. Single-choice field values use the borderless `Selector` field appearance; people use `AssignmentSelector`; communication providers use `CommunicationMethodSelector`. Popups may use their own bordered floating surface. Use established shared primitives inside values instead of local imitations.
- Every field popup uses `AnchoredPopup`, anchored to the exact pressed field value. It opens directly above that trigger, is clamped within the visible viewport, scrolls internally when space is constrained, and portals in front of page, shell, and same-origin iframe content. This placement is recalculated while the page, visual viewport, trigger, or popup changes size or position.
- Omit fields that do not apply. Do not render decorative empty rows to balance the columns.
- Long descriptions may span both columns. Record-specific analytical summaries such as poll funnel statistics remain content, not fields.

### Autosave in field blocks

Editable `DetailFields` use one field-block save contract across record pages. Keep the visible field value in the mounted record owner and show local edits immediately. Debounce ordinary typing (about 800 ms), save selections immediately, flush on blur and workspace navigation, and serialize writes for the same record. Do not make the field wait for a page reload. `WorkspaceAutosaveForm` is the shared form implementation for simple records such as Notes; record draft queues are appropriate when conflict resolution, offline persistence, or dependent mutations require them. Both implementations must obey the same feedback, validation, and navigation rules.

A save validates authorization and record ownership on the server, writes only the submitted fields, and returns a confirmed result. Show `Saving…`, `Saved`, and a recoverable inline error only when each state is true. Never erase the edited value on a failed request. Keep a failed draft available to retry. A server revalidation or background refresh must not overwrite a pending local edit. Records with concurrent editors should use a revision or updated-at precondition and expose a conflict choice instead of silently replacing another editor's work.

The field block renders from the initial detail read. Autosave must not add an extra read or provider call to the useful-content path. Reuse the authenticated record owner; keep requests scoped to one record, coalesce repeat edits, and avoid rebuilding the entire detail page for every keystroke. Use `AutoGrowTextarea` for editable descriptions. Preserve exact validation limits from the server in the control. Read-only fields remain ordinary `DetailField` values and do not trigger writes.

Relationship, work-item, asset, and Note detail pages apply this contract wherever their fields are editable. A record-specific mutation may keep its own queue, but it must share the contract above and the field primitives. New editable detail fields must be wired into autosave before release; a separate Save button in a modal is reserved for multi-record or irreversible operations.

### Work item content

Work item details separate Description (a short goal), Instructions (the editable procedure and completion requirements), and Evidence (immutable source text). Description and Instructions use the same quiet multiline editor and preserve independent drafts/conflict recovery. Evidence uses plain, selectable, tightly spaced text with no editor, blank paragraphs, cards or source badges. `DetailField stackOnMobile` places the label above long text below the small breakpoint so instructions remain readable; other fields retain their label track. The original SOP remains a linked asset. Full Instructions and Evidence belong only to the selected detail read; list and queue summaries use Description.

### Record-specific content

- Unique content follows the fields block at the normal `mt-5` or `mt-6` page rhythm and may use the surface best suited to its interaction.
- A relationship Gantt, onboarding timeline, asset preview, poll funnel, or diagnostic payload is allowed to retain its own internal design because it is not interchangeable record metadata.
- Do not repeat the record name, category, ID, overall status, or general details heading inside this content.

### Record attachments

`RecordAttachments` is the shared attachment block on relationship, work-item, and Note details. It uses `DocumentCatalogue` cards for linked assets and notes: a name, short type or context, and an authorized preview when available. Where the person may download assets, a Select toggle beside the heading turns the shown asset cards into choices (`DocumentCard`'s `selection`, with the same checkbox as `AssetGalleryCard`) and offers one download for the selection, sharing `useAssetDownloads` with the Library's Assets tab; notes and assets without a stored file stay visible but cannot be chosen. The final Add card opens an anchored choice popup for creating an asset or Note with the parent record selected, or linking an existing one. The popup must float without moving detail content. Creation and linking validate workspace ownership on the server. A Note cannot attach itself.

The heading is `Attachments`. Do not add Refresh or Upload header buttons. Cards use the same square document language as SOP pages. Fetch this optional block when it nears the viewport; bound rows and signed previews and keep originals on demand. Reuse a recent authorized result when switching tabs, refresh quietly, and show errors without blanking existing cards. Place attachments after ordinary record content and before `DetailDangerZone`.

`AttachmentsBlock` and `AttachmentPreview` remain for legacy surfaces until those surfaces move to the catalogue. Do not introduce a new detail-page variant.

### DetailDangerZone

```tsx
<DetailDangerZone>
    <DetailDangerAction
        title="Archive relationship"
        description="Removes it from active lists while preserving its history."
        control={<DetailDangerButton>Archive relationship</DetailDangerButton>}
    />
    <DetailDangerAction
        title="Delete relationship permanently"
        description="This cannot be undone."
        control={<DetailDangerButton tone="delete">Delete permanently</DetailDangerButton>}
    />
</DetailDangerZone>
```

- The danger zone is the final block in the primary content column. Nothing ordinary follows it.
- It is not a box. A hairline separates it from the page, a small red `Danger zone` heading names it, and the red lives in the buttons. The treatment must read as a warning without becoming the visually loudest block on the page.
- Actions are divided by the ordinary hairline. Each row presents a title and concise consequence on the left and one fixed control on the right; controls stack below the explanation on mobile.
- Archive is always first and uses the quieter red-outline button. It removes a record from active views while preserving history and dependencies.
- Permanent deletion is always last and uses the slightly stronger button (a dark-red tint as well as the outline), never a bright solid red. Its wording must be explicit, and its confirmation must identify irreversible consequences and dependent records.
- Other destructive lifecycle actions, such as restarting onboarding, may sit between Archive and Delete and use the outline treatment.
- During the visual-definition phase, unavailable archive/delete actions remain visibly disabled with an honest explanation. Do not connect a destructive control to an unrelated mutation or imply that a placeholder works.
- Owner/admin visibility, confirmation, server authorization, archive persistence, restoration, and dependency-aware permanent deletion are functional requirements. The shared visual primitive does not replace them.
- Records that are deliberately immutable for audit or compliance may disable both controls pending a documented retention decision; they must not silently invent different danger-zone styling.

When the archive lifecycle is implemented, active lists exclude archived records by default and the proposed Library `Archived` tab becomes the shared restoration and permanent-deletion surface. That future behaviour must reuse the same archive terminology and must not change this visual contract without updating the components and this document together.

### SectionHeading

`SectionHeading` (`components/detail`) heads a section inside a record or client page: `text-xs font-medium text-neutral-500`, with an optional count beside it and an optional quiet action at the far end. It is deliberately small so the content beneath it leads. Sections are separated by space (`mt-8`), not by boxes or rules. Do not use `text-lg` headings inside a page.

### Client page

In the Today layout everything that belongs to one client lives on that client's page. Every one of their pages starts with `ClientPageHeader` (`components/relationships/ClientPageHeader.tsx`; `FramedClientPageHeader` on pages the shell shows in a frame):

- A 36px mark with the client's initials, the person's name as the `text-xl` title, and beneath it one quiet line: `RelationshipStage`, the business, and `Test` when it applies. Onboarding's `Stuck` label sits with the actions.
- `Chat` is the page's one primary action, at the right, on every tab. It docks the client's conversation where the docked Comms panel is offered and opens the full conversation where it is not.
- The tabs, in order: **Overview**, **Work**, **Onboarding**, **Connections**, **Files and notes**, in the `PanelTabs` text style. Someone who has Campaigns also gets **Campaigns** between Connections and Files and notes (the campaigns run for that client, `docs/client-campaigns.md`); with six tabs a phone's strip scrolls sideways. A person sees only the tabs they may open (`clientPageTabs` in `lib/client-page.ts`, from the context's `clientTabs`). There are no other buttons leading to the client's things. On a phone the strip runs to both screen edges (the page's 1rem gutter), the gap is 14px and a tab may give a `shortLabel` (`Files`), so all five fit a 375px screen; on a narrower one the last runs off the edge rather than stopping short.
- The tabs are sections of the client's one page (`?tab=`): switching is in place, the address can be shared, and a section that reads on its own does so once, the first time it is opened or pointed at, and then stays mounted. Someone who cannot open the relationship page gets the standalone pages they may open under the same header.

**There are no cards on a client's page.** Every collection is one-line rows between hairlines (`ListRow`), every fact is a property row, and every section starts with a `SectionHeading` whose quiet text action (`All work`, `Add service`, `Add`) replaces an "add" card.

Overview is two columns from a 56rem page (`@4xl`). The main column is activity: the client's values on one line; **Next up**, the first five items of their queue (title, service in grey, assignee, status diamond) with `All work`; **Services** (name, assignee in grey, stage diamond; the name opens the service); **Engagement, last 14 days**, three plain numbers each over a 36px trend line with no box, axis or caption; then the danger zone. The **Details** column (19rem) is facts, as property rows with a 6rem label (`DetailFields narrow`; a hand-built row uses `narrowPropertyGrid`): the editable details (inputs that look like text until hovered or focused), manager, source and onboarding status; **Contact**, one row per way to reach the client (the address, or a `Status` for a messaging channel or the portal) that opens that method's dialog; **Activity**; and **Notes**. Every property row is 36px, editable or not, and typed values start on the same edge as plain ones. The save line under the details keeps its height and says nothing at rest.

Narrower than 56rem (a phone, a tablet, a desktop work area beside the docked chat) the two columns dissolve into **one list in reading order**: values, Next up, Services, Contact, Details, Notes, Activity, Engagement, and the danger zone last. Inside Details the manager, source and onboarding status lead and the editable record (which starts with the name the header already shows) follows. The columns are `display: contents` below `@4xl` and each section carries its place as an `order-*` class reset at `@4xl`; do not make a narrow client page open on a form, and do not build a second copy of a section for phones. On a phone a property row is 44px with a 16px value (`touchPropertyRows`, `touchPropertyRow`, `touchPropertyValue`), the size an editable field must have there, so Contact, Details and Activity keep one rhythm. Engagement stays three across; a long label takes a second line and the numbers still share one. A block that reads on its own holds its height while it waits.

Work is the client's whole queue as the same one-line rows, with paging and a quiet `Refresh`, then the service timeline. Onboarding shows `n of m steps done` over a 3px progress line, the session's services and modules as one grey line, and each step as a row (status diamond, title, module in grey, status word, when) that opens to the client's answers as property rows and their uploads as links; then the link controls and, for admins, two access-link rows. Connections is the connections `List` under a `SectionHeading` with `Add connection`, and the agency connection as one grey line. Campaigns is the client's campaigns as one-line rows (name, how many not booked, status diamond) under a `SectionHeading` with `New campaign`, and one grey line on whether the client can be texted. A section that is loading shows hairline rows of `LoadingPulse`, never a spinner or a card.

Every tab is the client's own page, so the sidebar, the breadcrumb and a docked chat treat all five the same way. `app-alerts.md` governs when a docked chat counts as read; nothing about that depends on which tab is showing.

## TrendChart

`TrendChart` is the canonical compact time-series graph. It owns the chart geometry, trend line, fading area gradient, axes, emphasized reference ticks, optional red exception bands, responsive labels, and keyboard/pointer tooltip behaviour. Feature code supplies normalized positions, numeric values, and already-formatted labels; it must not recreate the SVG treatment locally. The default dark surface retains the white line treatment; use `surface="light"` on public or onboarding-style light surfaces.

The active point uses a vertical guide, a clearly outlined marker, and a near-black readout with a muted date and white bold value. Keep the readout value independent of the series colour so an agency's dark primary colour cannot reduce contrast. Pointer users hover; touch users tap and retain the value; keyboard users focus each day's hit target and may dismiss it with Escape. Hit targets span the plot height and must remain wide enough to select between adjacent days.

Use the neutral white line for ordinary measurements and activity volume. Use `tone="red"` only when the series itself measures errors or critical failures; it changes both the line and its gradient. Red bands mark exceptional or missed periods behind another series and do not change the meaning of the measured line itself.

```tsx
<TrendChart
    ariaLabel="Messages sent over the last 30 days"
    points={points}
    startPoint={{ position: 0, value: previousValue }}
    domainEnd={30}
    min={0}
    max={100}
/>
```

Pass `reveal` to animate the trend line and gradient together from left to right on mount. Key the chart by the selected period to replay this on range changes. Axes remain steady; reduced-motion preferences disable the animation.

Use `breakBefore` on a trend point when missing observations should interrupt the line and area. Do not turn periods with no denominator into a zero error rate.

## Client portal reports

Meta Ads, Google Search Ads, Google Local Services Ads, and future client-facing provider reports use `ClientPortalReport` inside their existing `PortalSection`. The shared order is report name and period/update metadata, optional account name or period control, three primary `QuickStats`, a labelled secondary-metric grid, an explicit no-activity state when every headline value is zero, optional charts, and a short provider-data note. Do not collapse secondary values into an unlabelled prose sentence or invent a provider-specific summary layout.

Charts remain optional because providers do not all return the same time-series data. When daily points are available, label the group `Daily performance`, state that a day can be hovered or tapped, and use light-surface `TrendChart` cards. A reporting improvement must reuse already-loaded or already-returned data unless a separately assessed provider query is necessary; presentation controls, local ratios, and formatting must not add a request, polling loop, dependency, or startup work.

Meta reports show the selected account and literal reporting dates. Preserve the last successful report and its timestamp when a refresh fails; show a warning instead of replacing figures with zero. Distinguish a valid empty provider response from incomplete metrics or the wrong account. Account maintenance uses the shared dialog and selectors, a scoped report preview, and explicit confirmation before changing the saved selection. Keep maintenance code and reads on demand.

## Workspace tab gestures

Mobile tab swipes scroll the strip. A stationary 650ms press lifts a tab for reordering; movement before the hold completes cancels drag activation. Desktop reordering starts after a short horizontal drag. Both use the same lifted preview outside the strip's clipping area, with a 140ms upward lift and subtle scale. Reduced motion uses an immediate offset. Drop and cancellation remove the preview immediately; taps, tab closing, and renaming retain their existing behavior.

## Operational responsibility controls

Settings > Teams uses the shared `Assignee` treatment with compact Seller and Manager checkboxes. Service eligibility is secondary text; permission controls and maintenance routing expand on demand. Maintenance responsibility uses the compact `AssignmentSelector`. Do not present workspace authority (Owner/Admin/Staff) as interchangeable with these positions.

`DeliveryUserPicker` is the shared compact multi-user selector for service eligibility and optional client-chat participation. It uses `List` and `Assignee`, adds search for larger workspaces, and keeps the list height bounded. POS makes one selection per purchased service using `AssignmentSelector`. The client and internal group rosters use shared assignees; internal membership is read-only, while the client manager controls optional client-chat participants.

## Relationship context

The relationship context is a companion reference, not a record detail page or a collection of navigable records. The shell and standalone pages share `ShellRelationshipContextPanel`: company/contact identity and `RelationshipStage`, services paired with `Assignee`, saved relationship notes, actionable contact details, optional secondary metadata, and `QuickStats`. Attached services use `RoundPill`; missing ownership reads `Unassigned`. Hide absent optional contact and metadata rows. Never label a failed data load as an empty service list or unassigned team.

In the Today layout there is no client column from `lg` up. The top bar's breadcrumb names the client a record belongs to and leads back to their page, which holds what the column showed. Below `lg` the panel still opens as the context sheet from the strip, in its `dense` form, on records that belong to a client and never on the client's own pages. `dense` means: no "Relationship context" label or record id above the name; contact values without their per-value label (kept for assistive technology), one line each with the copy control; and one secondary `Chat` button under the stage where the dock is offered.

Keep permission-aware shortcuts in a compact two-column navigation area outside the scrolling body; mark the current destination. Client Connections links to its supported collection with a relationship filter, never an invented detail route. That shortcut also requires a matching service and an eligible relationship. Service data respects the viewer's relationship/service scope. Use the existing relationship description as the notes source.

At `lg` and above, retain the desktop sidebar preference and reserve its width in the page. Below `lg`, context opens explicitly from the tab-bar icon in the shared `SideDrawer`: a right-edge `240ms` slide on the shared `cubic-bezier(0.22, 1, 0.36, 1)` ease, matching the left navigation's own slide timing, bounded below the intact interactive top bar using the existing shell viewport measurements. Its stationary dimmed dismiss surface covers only the area below that bar. Covered panel/tab content is inert while open; focus moves into the drawer and returns on dismissal without stealing focus from a header action. Use a nonmodal dialog inside the shell, never a portalled top-layer modal. Left and right navigation close each other. Escape/backdrop dismissal is supported. Reduced motion disables the slide; dismissal is immediate. Opening this drawer does not change the desktop preference. Close it on navigation, tab switches, and desktop resizing. Identity and lifecycle come first, followed by contact details, services/team, notes and secondary metadata. Contact values wrap and offer link/copy actions with visible success or failure feedback. Context messages carry their route identity so a late response or cleanup cannot replace another destination's reference. Unsupported routes do not erase the desktop preference.

`SideDrawer` takes `side="left"` for a left-edge sheet with the same surface, timing, inertness, focus and dismissal rules (`betelgeze-drawer-left`, also disabled under reduced motion). Nothing uses the left side at present; the context drawer stays on the right.

### Docked Comms panel and SegmentedSwitch

In the Today layout at `lg` and above, Comms is a docked panel: flush to the right edge, from the top bar to the bottom, with a hairline left edge (`border-card-border`) on the page canvas, at level `35`. It is not a floating card. It is `--workspace-dock-width` wide: 20rem, then 24rem from 1280px, 26rem from 1440px and 30rem from 1680px. While it is on screen the work area ends where it begins (`body[data-workspace-dock="shown"]`), so no page, native or framed, is covered. Nothing dims or becomes inert. It is not offered below `lg`.

The top bar's `Comms` button (`Button` secondary, with `UnreadMessageCount`) opens the conversation list; `Chat` on a client's page opens that client's conversation, which shows only beside pages that report that client. The header carries `Comms` or the client's name in `text-sm font-medium` and a close control, nothing else: there is no "Open full view".

`SegmentedSwitch` is the control for two or three views of one companion surface: a canvas-coloured track with a
`border-card-border` edge, 30px segments, the selected segment on `bg-neutral-800` with primary text. It reports
`aria-pressed`, never navigates and never filters a collection; use `PanelTabs` or `FilterRail` for those. Nothing uses
it at present; do not use it for a one-way action such as opening a chat.

While the panel opens it shows message-shaped `LoadingPulse` placeholders on the dark canvas, never a white frame. A
panel that cannot confirm its work is saved stays open with a short red notice in its header. `app-alerts.md` governs
when a docked chat counts as read.

## Client portal calendar

Connected GHL portals show a month calendar in place of the BE appointment list. The in-app Appointment Setting panel and unconnected portals retain their current behavior. A date grid is a temporal view; its selected-day appointments use the shared embedded light `List`. Appointment titles open the shared retained detail view on demand. Back preserves the selected calendar, month, day and mounted calendar. Editing remains deferred.

Calendar details and appointment links from operational messages share `ClientPortalAppointmentDetails`, using light-surface `DetailPageHeader` and `DetailFields`. Their authorization paths remain separate. Show the saved update time, explicit calendar time zone, available contact, meeting and permitted booking details. Keep cancelled and removed records readable with their state clearly labelled. A summary capability grants access to that appointment only and must not expose a whole-portal session token. It remains tied to the current active portal session and verified agency hostname. A version in a notification link identifies when a newer saved version is being shown. Do not infer original form answers, assigned staff names or client visibility for internal notes from a contact record.

Use saved, verified calendar selections when configured and retain the identified-owner fallback for legacy connections. Multiple saved selections use the shared selector; clients cannot browse calendars outside that selection. Show private blocked slots as muted Busy events and cancelled appointments with a struck-through title. Use box-less month arrows, a filled today marker and a restrained selected-day outline. Small screens show appointment counts in date cells and readable times underneath for the selected day. Keep the full month above the provider cards on smaller screens; preserve Results/Files state. State the GHL location timezone and last successful provider check. Empty cached months, unloaded months, stale coverage and permission failures must be distinguishable. Calendar management stays read-only.

An active visible calendar may quietly read stored state once per minute. Provider range refreshes are durably queued when the selected range is at least five minutes old; hidden views and the calendar behind opened details do not poll. Reuse bounded cached ranges during navigation. Calendar rows use that provider snapshot; opening an appointment reads the latest retained details shared with its WhatsApp summary. Do not join appointment history into every calendar read or label a stale empty range as proof that nothing is scheduled. Connection revision or access changes fence late responses and clear incompatible cached details.

Portal titles may use a contact name and city only through the appointment's explicit GHL contact ID. Keep the original title in a truncated supporting row and label the contact location in the selected-day list; do not imply that it is a job address. Do not infer opportunity/project details from a shared contact. Optional contact-detail loading has its own subtle text status and must not disable calendar controls.

## Retained WhatsApp template buttons

`MessageTemplateButtons` renders authorized retained outbound button evidence inside the existing message bubble. Show its original label and a shortened destination, keeping the complete target in the link. Open explicitly without prefetch and suppress referrer propagation. Prepared, accepted, delivered, read, failed and uncertain states follow the existing message evidence; retaining a button does not prove WhatsApp displayed it or that anyone clicked it. Older messages without retained components keep their existing appearance. This presentation must not own message reads, unread counts, receipt updates or subscriptions.

## Service progress and relationship details

Relationship value summaries use `CRV` for current monthly recurring value, `PRV` for estimated monthly recurring value of negotiating services, and `ARV` for gross recorded all-time revenue. Explain each abbreviation on hover/focus. Show ARV only to owners and admins, and load its historical aggregate after the detail header appears without delaying initial relationship content. Completed historical services omit catalogue prices in their detail dialog. Their Edit service form places Cash collected immediately under Assignee; the existing Save change action updates it with any service edit, without creating a sale or charge.

`ServiceStage` uses the established stage geometry for the progress of one assigned service instance: Negotiating, Awaiting payment, Onboarding, Setup, Maintenance, Completed, For later or Declined. The relationship itself has no aggregate stage badge. Legacy stage controls remain only on workflow surfaces awaiting their own cutover. Unknown historical service progress displays Review needed instead of guessing a delivery stage.

Relationship routes share `NativeRelationshipsPanel` in the server-rendered and native shell paths. They use `DetailPageHeader`, visible `DetailFields`, the existing `RelationshipGantt`, a relationship work queue, and `DetailDangerZone` in one continuous page. Do not divide relationship details into Services/Work/History tabs. The chart's expandable left column shows service histories: one named service instance per root, then recorded/current lifecycle stages and real work beneath its chevron. Do not repeat the current stage beneath the service name. Omit earlier stages with no recorded visit; they were skipped rather than empty history. Generated service-group wrappers are view-only and flatten into the applicable lifecycle stage so the service name is not repeated, while genuine nested work remains nested. A single service starts expanded. Selecting a service name opens its centered detail dialog. Legacy services repeat their recorded relationship lifecycle dates without cloning real work; new instances use recorded service stage events. Virtual rows cannot be dragged or opened as work items. The queue uses `List` below the chart alongside the attached-item gallery on wide desktop; its title is the canonical open action, the operational status stays at the primary row's right edge, and service/assignment/creator metadata belongs in the secondary row. On wide desktop the complete queue region matches the height of the adjacent Services and Contact column; on smaller screens its body is capped at 24rem. In both cases, queue records scroll inside that region while its heading and pagination remain fixed. Commercial history is a secondary disclosure. `PanelSectionTabs` remains available for other local sections that load on demand. Catalogue choices use `SelectorDrawer` and `SelectorOption`; stage and entry choices use `Selector`; eligible people use `AssignmentSelector` and `Assignee`.

New relationship creation asks for the name, at least an email or phone, optional company, and secondary Test metadata. Services are assigned from the detail. Negotiating catalogue estimates and committed sale snapshots are shown separately, grouped by currency and billing cadence. Deferred services are excluded from negotiating estimates.

### Relationship card workspace and sale dialogs

Active delivery service details offer **Transfer assignee** to owners/admins through the shared centered dialog. Load eligible people and the exact work/access preview on demand. Show the current assignee and recipient with large compact `Assignee` portraits, a directional arrow and `AssignmentSelector`. Use the selector’s `triggerContent` for a wrapping name below the portrait; the choices retain canonical assignee pills. Enable **Confirm** once a recipient is selected, then reveal the work/access review using `List`. Portraits load independently through the existing authorized member-profile endpoint; they never gate selection, confirmation or recovery. Arrow motion runs once on selection and respects reduced motion. Distinguish selected work from retained explicit ownership, shared work and independent access. Require a reason and review acknowledgement. Freeze an uncertain save to its original request and provide an explicit same-request retry or device-journal recovery. Show committed success before refreshing the service. This does not restore retired Appointment Setting screens; the release and speed gates are recorded in `docs/assignee-transfer/implementation.md`.

The same service detail dialog shows one **Service team** `List` beneath the service fields, replacing a separate static "Primary assignee" field. Its first row is always the current owner (the primary assignee), identified by `Assignee` and a `RoundPill` "Owner" badge; changing the owner stays the dedicated **Transfer assignee** flow above, not an action inside this list. Additional rows are the service's shared-queue roster — people who already share its work queue and the relationship's internal Team chat — each removable in place. Adding a person opens the existing `SelectorDrawer` picker scoped to that service's eligible people; choosing someone saves immediately rather than requiring a separate staged "Save" step, matching one-action-per-row list semantics. Only the relationship's fulfilment manager additionally sees an "In client chat" toggle per roster row, reusing the existing client-chat participant permission RPC under the identical manager-only authorization — this is a second entry point into that already-governed mutation, not a new permission rule. Roster members also see relationship-linked assets through the same eligibility, matching the work-item-linked assets they could already see; this list does not add a separate asset-visibility control.

The relationship Queue offers **Refresh queue** in its header through the existing authorized reader. Keep its current page, rows and scroll while refreshing, show local pending/error feedback, and disable duplicate refresh clicks. Transient failure retains the last readable rows; confirmed access loss clears them. A manual refresh must not remount the workspace, disturb unrelated drafts or start background polling.

Relationship detail keeps the record header, fields, History Gantt, and danger zone. `DetailPageHeader.summary` is an optional bold, wrapping row below identity and above its divider. Relationships use it for current and potential monthly recurring value; preserve separate currencies. Current value uses active service commitments; potential uses Negotiating estimates, excluding Declined.

Below History, use Queue on the left and Services/Contact on the right on wide desktop; stack Queue, Services, Contact on mobile. Attached services and contact methods are an attached-item gallery, not the navigable record `List`. Use `AttachmentCards`, `AttachmentCard`, and `AddAttachmentCard`; use `List` for catalogue choices, queue records, and commercial history. Relationship-detail galleries use the shared compact 4:3 treatment for less empty space, with larger centred thumbnails and names capped at two lines; their final plus cards use the same ratio. Other attached-item galleries remain square by default. Secondary text truncates and the detail popup exposes full content. POS cards with expanded price/assignment controls may grow below their selection face. Inactive cards are grey; verified operational failures use the restrained red border. Retain labels so colour is not the only distinction.

`CenteredDialog` is the shared compact modal for attached-item details and stepped sales. It uses the native top layer, Escape/backdrop dismissal, focus containment/restoration, an internally scrolling body, and a fixed header/footer. Use its `short` variant for compact forms that should stop at 38rem and scroll internally rather than growing to the viewport height. Shared native dialogs release their top-layer backdrop when their native or iframe tab becomes inactive, retaining their form state; cleanup must never refocus a hidden tab. `AnchoredPopup` remains inside an enclosing native dialog so selector menus are visible and keyboard-accessible. Onboarding preview uses its own native top-layer dialog above the sale dialog.

The relationship fields contain name, company, role, location and notes. Contact addresses are edited inside Contact cards through the same durable background draft owner. New relationships require email or phone. No standalone messaging-confirmation block is shown. Contact facts and thumbnails load only when needed; never download message histories for a card.

The service POS opens as a centered dialog with Services, Onboarding, and Send link steps. Its first step extends the attachment cards with Additional one-time fee (or One-time fee), Recurring payment, and shared assignee controls. Preserve the catalogue billing schedule; reject services with different recurring schedules in one sale rather than silently converting them to monthly prices. All candidates must be reviewed before advancing. Unselected services become Declined atomically on successful sale submission; cancelling or previewing changes no service stage. Declined services remain sellable. For later is retained only as historical compatibility data, not a new choice. The second step includes the actual published onboarding preview. The final step selects eligible messaging channels and requires explicit acknowledgement of the reviewed first payment and subsequent recurring amount. Editing prices invalidates that acknowledgement. Direct email/calling actions remain on their contact cards.

Relationship POS prices retain typed decimal text while editing and normalize to two decimal places on blur. Module composition uses sky RoundPills; the add-service catalogue uses emerald service pills with its default amount due at checkout and subsequent recurring schedule. Enter leaves a single-line relationship field through its normal blur/save path; Notes retains multiline Enter. Relationship history is communicated by the Gantt, without a separate Sales and onboarding history disclosure.

The relationship add-service popup uses its single dialog heading, then search and an internally scrolling catalogue capped at two 6rem service rows on mobile and three from `sm` upward. Selection reveals the existing configuration fields.

## SOP catalogue and records

SOPs are a category in Library, not a separate sidebar panel. Library navigation
opens SOPs for every workspace member; workspace-wide Work Items and Assets
categories keep their existing admin access. Keep existing SOP record URLs and
workspace tabs stable. SOP covers use `DocumentCatalogue`; attached files and the
Assets category share `AssetGallery` and `AssetGalleryCard`. Add-file controls in
these galleries use `AddAssetGalleryCard`, which keeps a 4:3 minimum when empty
and stretches to the full metadata-card row height when assets are present.

The Assets category uses the shared `AssetLibrary` in both standard and resident
panels. Right-clicking a card (or Shift+F10 while focused) opens Select and Download
in `AnchoredPopup`. Select mode shows native checkboxes in each card's top-right
corner; clicking the card also toggles its checkbox. Preview and metadata elements
retain their mounted identity across selection changes; sibling card actions and
checkboxes must not replace the preview's ancestors or nest interactive controls.
Files without a downloadable original are disabled with an explanation. The header
replaces New asset with Download N assets and uses Cancel to leave selection.
Select all visible and Clear selection act only on the loaded authorized cards;
show the selected count, known bytes and explicitly unknown sizes. Block more than
24 files or a known archive size above 500 MiB locally, preserving the selection.
One file downloads directly and multiple files download as one streamed ZIP.

Native downloads clear only the requested selection and report Download requested,
with Select again recovery against the complete current authorized selection.
Never claim a browser-owned download finished saving. On supporting browsers,
Save ZIP as offers a location picker for multiple files and streams directly to the
chosen file. Invoke the picker in the user gesture, lazy-load transfer code, and
report ZIP saved only after the writable closes successfully. Cancellation and
failure preserve current choices; successful saves clear only the requested IDs.
Show local status/error feedback through Status and allow explicit cancellation
or retry. No file buffering, extra preflight request, automatic retry, polling,
Downloads history, sharing grant, or shell navigation change belongs to this flow.

SOP details use the standard detail header, inline autosaving Name and Description,
a Services field, the Assets gallery, and the admin danger zone. There is no separate
Edit details form or Linked services section. Text edits compare the field baseline
atomically, preserve conflicts, and flush before navigation. Archive reads the current
record version after flushing edits, so it cannot overwrite a recently saved field.

The Services field uses `PillField`: existing `RoundPill` values followed immediately
by a small, box-less plus button. Pressing it opens the shared anchored `SelectorDrawer`
with services rendered as pills. Selection saves immediately. Removable values have
an accessible remove control. Keep catalogue searches and pagination bounded and
load choices only while the popup is open. Use this pattern for future multi-value
fields; do not create a second local pill-plus implementation.

A service is assigned to an SOP. The SOP's main procedure supplies the generation
source for every assigned service; users never select a document per service. A sole
readable attached file is adopted automatically. With several files, choose Use as
main procedure on the relevant asset card. Changing it updates future source bindings
atomically and leaves published work and source history intact. Generation still
reads one main procedure; supporting assets are not silently claimed as extracted.

Asset cards show image thumbnails for small images, a format cover otherwise, and
open the selected file in a shared dialog with preview, download and interpretation
controls. Large originals, PDF viewers and playable media mount only on request;
closed cards never load full PDF/video/audio viewers. Preserve bounded independent
asset pagination and pause opened media when the workspace tab is inactive.

`CollapsedPillLinks` shows three linked records followed by a `+N` pill for the rest.
The overflow opens an anchored, scrollable list of links. Asset detail Work items
fields use it in both routed and native views; do not dump every linked task into
the field. Counts and links must already be scoped to the viewer's permissions.

Only Owner/Admin can edit SOPs, assign services, select the main procedure or upload.
Staff can view/download SOP assets. Saving, upload, interpretation and generation
remain separate operations. No parser or model call runs during navigation or field
editing. Archive preserves records, sources and interpretations; permanent deletion
remains unavailable.

## Personal work queue

The personal queue uses `PanelTabHeader`, `QuickStats`, `FilterRail` and the shared
`List` bands. Its first ready/current item keeps the regular title and status bands
and adds a modest goal, recommendation reason, estimated effort and execution controls
beneath them. Following items retain the normal two-band list anatomy. This featured
execution area is the only intentional expanded record; opening a dispute never
inserts content into the list. Use `CenteredDialog` with native focus containment,
Escape/backdrop dismissal and focus restoration. The dispute popup uses the shorter internally scrolling variant, has a fixed-footer Submit dispute control, required details for Other, and an explicit internal-team routing explanation. Pending and failed submissions retain the draft; acknowledgement advances the queue. Ready items display one qualitative urgency band; execution state replaces it while in progress or blocked.

**Refresh queue** is a `ghost` `sm` `Button` in the header's action slot, never a loose link between the rail and the list. An empty view is one quiet line under a hairline in place of the list, not a row inside it. With no open work at all the statistics and the rail are omitted: the page is its heading, a green `Status` reading `No open work`, and one sentence. On the Today page the side column's first heading sits on the title's line.

## Communications unread navigation

A chat counts as read only in the selected workspace tab, in a visible focused
app window, with the latest messages in view. Retaining a chat in another tab
does not mark new messages read or suppress its notifications. Confirmed read
receipt positions propagate to every open copy of the conversation. On the explicitly enabled device protocol, badge positions propagate only within the same browser installation; account-wide alert suppression stays shared.

Use `UnreadMessageCount` for navigation counts. Inactive Communications tabs show
the combined unread total; when no Communications tabs exist, show that total to
the right of Communications in the sidebar. Hide zero and display `99+` above
99. Section and conversation counts clear only for the corresponding read
messages; unrelated conversations and later arrivals remain unread. The shell's
summary is independent of whether a chat panel is mounted.

`app-alerts.md` governs these behaviors and requires explicit permission for
changes. Conversation rows and section counts consume the shell's scoped
summary after it arrives; use the same `UnreadMessageCount` primitive for `99+`
in all three places. A selected chat is never itself a zero-unread override.

On the device protocol, missing conversation previews use an inline spinner and
“Loading messages” in the existing preview slot. Keep the last usable preview
during refresh; distinguish retryable failure from a confirmed empty chat.
Unknown counts must not look like a confirmed zero or disappear from the Unread
filter. On-demand latest-preview search shows its progress until all matching
metadata pages complete; selection and the composer remain independently usable.


### Service pricing and unpaid corrections

`ServicePriceSummary` owns the shared payment breakdown across service defaults, service detail, POS review and the public onboarding payment page. For recurring services show Additional one-time fee, First recurring payment at checkout, Due at checkout, and After checkout with the actual cadence. Example: $500 additional fee plus $1,500 every month means $2,000 at checkout and $1,500 every month afterward. The subscription starts on checkout; this model has no deferred first charge or special introductory price. Show the currency beside the total. Use `DetailFields`/`DetailField` with mobile stacking and the appropriate light/dark surface. Catalogue values are explicitly defaults, while sold service detail and checkout use effective agreed terms.

Owner/admin Correct prices is available on unpaid selected-service sales. Load its bounded editor only on request. Require a reason and acknowledgement; keep the onboarding link, frozen sale, services and assignments. Reserve the correction, verify and expire an existing open unpaid Stripe Checkout, then append the amendment. An uncertain result must recover the identical request; completing or processing payment prevents correction. A stale public payment page must return to the current price breakdown before proceeding. The correction does not resend messages. Cancelling delivery must explicitly explain that recurring billing continues until cancelled in Stripe.

### Client Connections

Client Connections shows actual saved provider connections for current (non-archived) relationships. Each GHL, Meta Ads access, Meta Ads reporting, or Google Ads connection is its own standard two-band List item. The primary title names the provider and relationship; the supporting row names the linked account and, for Meta, distinguishes account access from Windsor reporting. Unconfigured setup candidates, archived relationships and retired snapshots do not appear in this operational list. Retained history and existing retirement storage remain intact.

Use one Status for each connection. Pending, expired, unverified and failed reporting connections use yellow; saved authorization alone is not proof of a working report. Advertising summaries load independently in bounded pages, with visible loading/error/retry states and no provider calls. A box-less three-dot icon in ListTrailing opens the existing provider editor or saved details. Refresh and Retire stay inside the GHL editor; retirement retains its separate confirmation.

The header's Add connection action opens a provider-first choice gallery: GHL, Meta Ads and Google Ads, each with its company logo as the thumbnail. `ChoiceCards` and `ChoiceCard` own this small visual choice gallery; it is a setup decision, not an operational record collection. Cards are stacked on phones and form three columns on wider dialogs. After choosing a provider, use the shared Selector for authorized current relationships. Read those choices on demand in bounded pages; explicit name/business search runs only on submit. A connection is never created by choosing a card or relationship.

GHL continues into the existing authorization/calendar flow. Meta Ads opens Windsor reporting maintenance; returning from authorization automatically loads authorized accounts, while report preview and explicit account confirmation remain required. Google Ads opens staff setup with explicit Send invitation and Check connection actions. Refresh only the affected advertising relationship after setup changes. Do not use client onboarding or portal tokens to perform staff setup.
