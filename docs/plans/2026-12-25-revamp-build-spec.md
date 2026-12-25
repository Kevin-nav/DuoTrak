# DuoTrak build spec

25 December 2026. Approved; build under way on branch `revamp/v2`. Replaces the "Order of work" in the revamp plan, which holds the findings and is kept out of this public repository. See also the [prototype](2026-12-25-prototype-check-in-goal-invite.html) and [design board](2026-12-25-revamp-design-board.html).

## Decisions

**Agreed**
- "u" and "o" are the logo and mascots: orange "u", blue "o". "The catch" is the check-in animation, and animations get a proper polish pass. Where this document says "tick", read "catch".
- People can use DuoTrak alone. The invite is offered after the first goal.
- Photo proof is optional and off by default.
- No Python backend.
- Gemini for AI, on a current model.
- An installable web app (PWA).
- Sign in with Google only. No email and password.
- It is for Kevin and people Kevin knows, not a public product.
- Above all: clear, easy, fun, and worth coming back to.
- Convex as the only backend.
- One partner per person at launch, stored per goal.

**Layout, approved 25 December 2026:** [app prototype, version 2](2026-12-25-app-prototype-v2.html). It replaces [version 1](2026-12-25-app-prototype.html), which showed calendars without saying which goal they belonged to.

## What was built

All eleven work packages were built together on `revamp/v2` instead of one branch each. Where this list and the sections below differ, this list is right.

- **Versions:** Next.js 16.5.3, React 19, Convex 1.52.0, Firebase 13.5.1, `ai` 7.1.20, `@ai-sdk/google` 4.0.149, all pinned.
- **First day:** the day a goal is created never counts as missed.
- **Missed day:** do it today instead (when today is free), do the small version, or let it go.
- **Reminders:** phone and browser push only. No backup emails are sent.
- **Budget:** a simple list on goals that already had one, seen only by the owner. The weekly partner review is gone; its old records stay in the database.
- **Journal:** entries become private notes. Old workspace pages stay in the database without a screen.
- **Photos:** check-in photos are deleted after 90 days, invite photos after 14.
- **AI:** ten plans a day per person, with a ready-made plan if Gemini can't answer.
- **Offline:** the main pages open from the copy on the phone, and ticks wait there until they can be sent.
- **Not built:** dark mode, sharing the recap as a card, pausing for a set time (a break lasts until you end it), a weekly export of the data.
- **Removed as well:** Google Analytics and OpenTelemetry.
- **Python backend:** `backend/` and `logs/` are removed.

Before going live: put the Gemini and push keys in Convex, deploy the Convex functions (the deploy workflow does not), then run `migrate:goals` with `{"write": false}` to look first.

## Backend

Judged as if starting from zero, ignoring the cost of moving.

**What DuoTrak needs from a backend:** screens that update live for two people, exact rules when both act at once, reminders in each person's timezone, push, private photos, chat, and one AI call.

| | Convex | Own TypeScript server (Hono, Drizzle, Postgres) | Supabase |
| --- | --- | --- | --- |
| Live updates | Built in | We build and run it | Available, wired per feature |
| Both people acting at once | Safe by default | Safe if we write it carefully | Same |
| Scheduled reminders | Built in | Add a job queue | Built in, more basic |
| Servers to look after | None | API, database, queue, backups | None |
| Leaving later | Hardest. The same code can run on our own server | Easiest | Fairly easy |
| Large reports, SQL | Weak | Best | Best |
| Entry cost | Free, then $25 per developer a month | A server plus our time | Not checked |

**Recommendation: Convex, and no second backend.** Most of what this app needs is what Convex does by default, and a small team should not spend its time running live updates and queues.

**Second choice:** Hono with Postgres. Choose it if owning the database matters more than speed of building.

**Reasons to reconsider later:** heavy reporting, video processing, a public API for other companies, or a Convex bill higher than running our own server.

**Keeping the exit open:** rules live in `packages/domain` as plain TypeScript with no Convex imports; screens call our own hooks, never Convex directly; a weekly export of all data is kept outside Convex.

**Rules for every public function:** the user comes from the login, never from an argument; ownership or partnership is checked; inputs are validated; each has a test for signed-out, stranger, owner and partner.

**Remove:** `backend/`, `k8s/backend-*`, Redis and Pinecone settings, `src/lib/api/client.ts`, `goals.ts`, `goal-chat.ts`, Supabase packages, and screens nothing uses. Delete Python only once the new AI path passes its tests.

### Sign-in

- Google only. Remove the signup, forgot-password and reset-password pages.
- Keep Firebase for this. Google sign-in and the Convex connection already work through it, so Better Auth is not needed.
- Before removing passwords, list existing accounts that only have a password. Match them by verified email when they return with Google.
- **Risk 1, installed iPhone app:** reports conflict on whether Google sign-in works there. The app uses a pop-up today. Test pop-up and redirect on a real iPhone before building on it. Redirect may need the sign-in address on our own domain.
- **Risk 2, links opened inside other apps:** Google blocks sign-in inside some in-app browsers. Invite pages must be readable without signing in, and must offer "Open in your browser" when needed.

### AI

- Model: `gemini-helium`, the newest stable fast model (December 2026), $1.50 in and $7.50 out per million tokens. A plan of about 2,000 tokens each way costs around 2 cents. The model name is one setting; the cheaper fallback is `gemini-3.5-flash-lite`.
- **Paying:** Google AI Pro includes $10 a month of Google Cloud credit that covers the Gemini API, roughly 500 plans. It must be claimed on the Google Developer Program benefits page, and needs a prepaid balance first (usually $5). If that balance reaches zero, calls stop.
- **Paid or free tier:** Kevin is fine with Google using the data. The credit still makes the paid tier the better choice, because the free tier's terms say not to send personal information, allow human review, and exclude apps offered to people in the EEA, UK and Switzerland. Free tier works as a stopgap for testing with made-up goals.
- Packages: `ai` 7 and `@ai-sdk/google` 4. Remove `@ai-sdk/openai`.
- One Convex action, `ai.draftPlan`: signed-in only, daily limit, timeout, cost logged. Output must match a schema; if not, or if credit runs out, fall back to a template.

### Versions to move to

Next.js 15.4.5 to 16.5, React 18 to 19, Convex 1.31 to 1.52. Pin exact versions; `framer-motion` and `@emotion/is-prop-valid` are currently set to "latest", which can break a build without warning.

## Goal creation

**Two taps:** tap a starter, tap Start.

1. "I want to..." with one text box and six starters.
2. The goal appears as a sentence: *I want to **read for 15 minutes**, **Mon, Wed and Fri**, at **8:30 pm**.* Tap any part to change it.
3. Start. It is saved, and the invite card is offered. "Later" is always fine.

- Typing "run mon wed 6am" or "call mum every sunday 5:30pm" fills in the sentence with plain code, instantly and without AI.
- A smaller version is suggested ("two pages") and counts fully.
- It works before signing in; we ask for sign-in at Start, and nothing typed is lost.
- Notification permission is asked right after Start, because the person has just chosen a time.
- Finish date, target number and photo proof live on the goal's own page, not here.
- **Something bigger:** say or type it, answer at most two tap questions, get week one only. Every line is editable. After each week: keep it, a bit more, a bit less.
- Editing changes the same sentence. Past days never change.
- Schedules use the owner's timezone. Today, new goals work out "today" on the server's clock.

Done when a new person has a saved goal in under 30 seconds, with no AI call.

## Pages

Thirty routes become about twelve screens, with three tabs: Today, Goals, Partner.

### Rules that keep it clear

1. **A goal looks the same everywhere:** picture, name, when, who with. Today, Goals, Partner and the recap all use this one row.
2. **Tapping a goal always opens that goal.** Only the circle ticks it.
3. **A calendar appears only inside a goal,** under its name, with a key.
4. **Feedback appears where you tapped.** The animation plays inside the row that was ticked.
5. **One main button per screen,** saying what it does.
6. **Everyday words.** "Partner", not "Us". "Taking a break", not "Archived".
7. **Any tick can be undone.**

Test: someone who has never seen the app can add a goal, tick it, and find last week's result without help. Try it with three people before calling the pages finished.

| Screen | Its one job | Replaces |
| --- | --- | --- |
| Today | Tick what is due today | Dashboard, today's tasks, approval queue |
| Goals | A plain list of every goal | Goals list with search and percentages |
| Inside a goal | Tick it, see its weeks, change it | Goal tabs, edit page |
| Partner | Their day, then your messages | Partner page, chat page, activity feed, notifications page |
| New goal | Start in two taps | Nine or ten step wizard, AI chat page |
| Sunday recap | The same goals with the week's count | Progress page and charts |
| You | Short settings and private notes | Profile, journal workspace |
| You got invited | Say yes to something specific | Two acceptance pages, pending pages, waiting room |
| Sign in | One Google button | Login, signup, forgot and reset password |
| Landing, Help, Legal | | Same, rewritten |

**Moments now designed:** first day, all done, missed a day, no partner yet, partner gone quiet, invited, no internet.

**Still to design:** nothing due today, partner left, invite sent but not answered, a hard week and a solo week in the recap, landing page, emails.

**Kept but moved:** existing journal entries become private notes; shared ones stay visible on Partner. Budget stays on goals that already use it.

**Installing:** Android shows an install button after the first check-in. iPhone shows a short picture guide, at the moment reminders are chosen.

## Inviting with a photo

1. After saving a goal, the card is already made from it.
2. Keep the illustration, or take or choose a photo. Crop and position by dragging.
3. Pick a caption (Kind, Funny, Dare) or write one.
4. Share opens the phone's share sheet with the image and link. On desktop: copy link, download image.

- **Formats:** square for chats, tall for stories. The story version includes a QR code, because a link inside an image can't be tapped.
- **Link preview:** each invite link shows its own card in WhatsApp and similar apps, made on the server.
- **Privacy:** before sharing, say plainly that anyone with the link can see the photo and caption. Strip location data. The preview shows first name only. Removing the invite deletes the photo from our storage; copies already sent can't be recalled.
- **Recipient page:** the card, what is being asked, how much effort, what they will see, then "I'm in", "Do it together" or "Not now". Readable before signup.
- **Rules:** secure random token, single use, 14 days, can be cancelled. Works with any email. The inviter approves the person by name before anything private is shared. Two people who invited each other are connected.
- **Email** remains as an optional way to send the same link.

Done when a friend can go from tapping the link to accepted in under a minute, using any email.

## Today and check-in

- One tap on "I did it" draws your half at once and saves in the background. Undo for 10 seconds. If saving fails, it stays on screen with "Try again".
- Then, optionally: add a photo, a note, or "I did the small version".
- **Shared goal:** the tick needs both people. **Cheered goal:** the partner's half is their cheer. **Solo goal:** a single-colour tick, so it never looks unfinished.
- Different schedules or timezones: ticks are per planned day, in each person's own day.
- **With photo proof on:** your half draws straight away; "seen by Kojo" appears separately. A slow reviewer never costs you anything.
- **Missed day:** move it, do the small version, or let it go. No red, no broken flame.
- **Main number:** ticks together this week. Existing streaks are kept in history but stop being the headline.

## Notifications

- Push on the phone and in the browser, email as backup. On iPhone, web push needs the app added to the home screen, so we show how at the moment someone sets a reminder.
- At most three a day: your reminder, partner checked in, partner cheered. Nothing between 9:30 pm and 7:30 am unless the person's own reminder is set then.
- Reminders run in each person's timezone. Nudges come from the partner, limited to one a day.

## Things we hadn't covered

| Topic | Proposal |
| --- | --- |
| Leaving a partner | Either person can, quietly. Goals stay with their owner. Shared history stays readable to both; new sharing stops. |
| Deleting an account | In settings. Removes profile, photos and goals. |
| Photos | Private to the pair. Deleted after 90 days unless kept in a recap. |
| Sunday recap | Ticks, up to three photos, one question. Shareable as a card, but only with both people's agreement. |
| Rest and holidays | Pause a goal for a set time. |
| Chat | Keep, but open from Partner. Cheers and check-ins appear in it. |
| Journal | Becomes private notes under You. |
| Budget | Keep for people using it. Hidden from new users until the core works. |
| Sound and touch | A soft vibration when you check in; sound off by default. |
| Accessibility | Respect reduced motion, readable contrast, works with a screen reader, 44 px buttons. |
| Dark mode | Warm dark version of the same colours, after the light one is finished. |
| Weak connection | Today opens from the last saved copy; check-ins queue and send later. |
| Landing page | Rewrite around the prototype. Remove unproven numbers and testimonials. |
| Measuring | First goal saved, first check-in, invite sent, accepted, both halves drawn. No emails or invite links in the data. |
| Paid plan | Not now. Avoid promises of "free forever". |

## Data changes

Add only; copy old data across; remove old fields in a later release.

- `goals`: `support_mode` (solo, cheered, together), `minimum_action`, `reminder_time`, `timezone`, `proof_required`, `paused_until`.
- `partner_invitations`: `goal_id`, `support_mode`, `caption`, `photo_key`, `card_style`, `claimed_by`; email and name become optional.
- New: `check_ins` (one per person per planned day, with full or small, note, photo), `cheers`, `push_subscriptions`, `weekly_recaps`.
- Existing completed tasks are copied into `check_ins`, so nobody loses history.

## Work packages

Each is its own branch and pull request, with tests, and leaves the app working.

| # | Package | Needs |
| --- | --- | --- |
| 1 | Safety net: tests run cleanly, checks block bad merges, Next.js security update | |
| 2 | Lock down Convex: logins, ownership, invite privacy, budget privacy, private files | 1 |
| 3 | AI into Convex with Gemini, then remove Python, Redis, Pinecone. Google-only sign-in | 1, 2 |
| 4 | Colours, logo, icons, base components, characters | 1 |
| 5 | Data changes and copying old data | 2 |
| 6 | Three-tab layout, new goal, Goals and goal page, solo use | 4, 5 |
| 7 | Invite cards, link previews, recipient page, accepting | 5, 6 |
| 8 | Today, check-in, shared tick, cheers, missed days | 5, 6 |
| 9 | Push, reminders, installable app | 8 |
| 10 | Partner page, You, leaving, account deletion, pause | 7, 8 |
| 11 | Sunday recap, new landing page, clean-up of old screens | 8 |

**Safe to run unattended:** 1, 3 (code), 4, 6, 8, 11, against a separate development database.

**Stop and ask first:** changing or copying live data, deploying, deleting stored files, replacing keys, sending real emails or notifications, anything that costs money beyond small AI tests.

**Every package is finished when:** types, lint, tests and build pass; permission tests cover new functions; screens are checked at 390 px and desktop; the pull request says what was not tested.
