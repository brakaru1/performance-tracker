# Performance Tracker — by Brandon Chan (v0.5)

A free, phone-first lift tracker for beginner-to-intermediate gym-goers in Malaysia with low S&C knowledge. It supports Brandon Chan's strength & conditioning coaching brand.

## The vision (every feature must pass this test)
"Every session tells you exactly what to lift, and why. Follow it for a block and you'll see the results, and understand how you got them."

The app sits between a tracker (records, never advises) and an AI coach (decides, but it's a black box). This app decides AND explains in one plain sentence, so users stay in control and learn as they go. Training blocks are the structure underneath, taught through the training itself, not through lessons.

## Files
- `index.html`: the whole app. One self-contained file (HTML, CSS, vanilla JS), no build step. Open it in a browser. Only outside dependency: `@supabase/supabase-js@2.119.2` (UMD from cdn.jsdelivr.net, pinned; sw.js caches it).
- `privacy.html`: privacy notice (PDPA 2010). DRAFT written by Claude: Brandon must fill `[CONTACT EMAIL]` and review it (ideally with a lawyer) before real users. Needs a Bahasa Malaysia version later.
- `v04-reference.html`: the old, cluttered v04. Reference only; don't edit. Reuse parts from it when features come back.
- `index-original.html`: an even older version. Ignore.
- `.claude/launch.json`: local preview server (`python -m http.server 5178`). Needed because browsers block localStorage on `file://` previews in some tools.
- `manifest.webmanifest` + `icons/`: home-screen install (name "Tracker", black "PT" icon). Icons were drawn on a canvas in Geist; redraw the same way to change them.
- `sw.js`: service worker so the app opens offline. App page = network first (3 s timeout, then the saved copy); same-origin files, Google Fonts and cdn.jsdelivr.net = saved copy, refreshed in the background; nothing else is cached (the database is never cached here). **Bump `VERSION` in sw.js when you change it.** Registered at the end of index.html (http/https only).
- `vercel.json`: no-cache header for sw.js. `.gitignore` keeps the old reference files off GitHub/the website.

## Hosting
Live: https://performance-tracker-pearl-six.vercel.app/ · Repo: https://github.com/brakaru1/performance-tracker (branch `main`).
GitHub repo → Vercel (free, static, no build step, root folder). Every push to `main` goes live in ~1 minute. The old claude.ai artifact link is retired (Google sign-in can't run inside it).

## Product decisions (v0.5, locked)
- **Three tabs only:** Today, Block, Progress. Settings (name, goal/days/experience → new block, equipment, Settings, account + Sign out, demo data on localhost only, reset) sit behind the profile icon.
- **Settings (profile sheet):** switches that belong to this phone only, stored in localStorage `pt_prefs` (not synced). Now: "Keep screen on during sessions" (`prefs.screenOn`, on by default): `wakeSync()` holds a Screen Wake Lock while a session is in progress (a set ticked or a rest timer running), releases it on Finish/Skip, asks again when the app comes back on screen. Disabled with a note where the phone/browser has no Wake Lock (iPhone home-screen apps need iOS 18.4+). The preview pane blocks wake locks, so test on a phone. A live lock-screen timer isn't possible for a web app (Apple Live Activities are App Store only), and the app can't beep while the phone is locked.
- **Account (Google sign-in, Supabase Auth):** signed-out users only see a welcome screen (vision line, 3 ticks, "Continue with Google", "By continuing you agree to the privacy notice"). PKCE redirect back to the same page. The signed-in user is kept in localStorage `pt_auth` = {id,email,name} so the app opens offline; it's cleared only by Sign out or a Supabase SIGNED_OUT event, never by being offline. On sign-in: Google first name pre-fills `S.user.name` (if empty), and `profiles.privacy_consent_at` is set if empty. Sign out sends anything waiting, then keeps the training on the phone. "Load demo data" shows only on localhost (so it never goes into real accounts).
- **Sync (offline-first):** the phone (`pt_v05`) is the working copy. `save()` → `syDirty()` → `syDiff()` (500 ms later) compares every row with `SY.snap` (a hash per row of what the account holds) and queues changes in the outbox `SY.out`; rows gone from the phone become deletes (`deleted_at` set, never removed). `syncNow()`: send outbox (upsert by id, in order blocks → sessions → sets → custom → profile), then pull rows with `updated_at` > `SY.cursor[table]`, merge (`applyRow`/`applyProfile`: a queued local change newer than the server row wins, else server wins), then send again. Runs on open, sign-in, back online, app shown/hidden, opening the profile sheet, and 1 s after changes. Nothing is sent before the first pull (a new phone can't overwrite the account). Rows the server rejects (4xx) go to `SY.failed` so they can't block the rest; network/5xx/401 = retry later. Stays on the phone only: `S.draft` (uploaded on Finish) and a block still on its overview (`b.setup`; the block it replaces is sent as still active until "Start week 1"). Different Google account on the same phone → phone data cleared (`syStart()`, `SY.owner`). **Import:** first sign-in on a phone that already has training and no `SY.owner` → "Move your training to your account?" screen (`importAsk`, `renderImport()`): "Move my training" (`importMove()`) uploads everything with its existing ids via the normal sync (account data is merged in, both kept); "Start fresh instead" (`importFresh()`, confirm) saves the phone copy to localStorage `pt_v05_aside` (nothing deleted) and loads the account. Mostly a safety net: almost no one used the app before sign-in. Reset while signed in clears the account too (soft delete + empty profile). After a pull: one active block kept (latest start), orphan draft dropped, onboarding skipped if the account already has a plan. Status in the profile sheet: "Synced" / "Saving…" / "Offline, will sync" (+ "N changes couldn't be saved").
- **Onboarding:** 4 steps (goal, days per week 1–7, experience, equipment), auto-advancing, then straight into Today.
- **Goals:** strength, hypertrophy ("Build muscle"), athletic performance, general fitness, fat loss.
- **Equipment:** one choice: commercial gym, dumbbells + bench, bands, bodyweight. Home versions come from `EX[key].alt`.
- **Phases:** only Build, Push, Deload. The last week is always Deload (same weights, half the sets). Push = last 1 week (blocks < 6 weeks) or last 2 weeks (6+ weeks). Build leaves 2–3 reps in the tank, Push 1–2.
- **Block overview (after onboarding):** shows the block (phases, length stepper), a training-day picker (Mon–Sun, must pick exactly `days`), and every session's exercises (tap to edit). "Start week 1" begins the block; "Change my answers" goes back to the questions and undoes the new block. Not shown for "Start next block" (plan and days carry over).
- **Calendar (Block tab, minimal):** a plan, not a rule. Done/skipped sessions sit on the date they happened; the remaining sessions are laid onto the next training days from today, so a missed day just slides the plan forward. Cells are coloured by phase (Build/Push/Deload), done = black with ✓, today ringed. Tap a day for the session. "Change days" edits the training days.
- **Moving sessions:** press-and-hold (touch) or drag (mouse) a planned day onto another day in its calendar week or the week before (e.g. Monday's session done on Sunday), or use "Move to" in the day sheet (shows "Week before" + "This week" rows). `moveRange()` limits it: not in the past, after every session of the previous block week, before every session of the next one. The session stays part of its block week wherever it goes. Dropping on another planned session of the same block week swaps them. Within a block week sessions can be done in any order; Today shows whichever is planned first. Moves are stored as `b.pins[week][dayId] = date` (whole week pinned on each move so nothing else shifts; past pins are ignored so the plan still slides). If the move puts two sessions that train the same muscles on consecutive days (by name: Full/Upper/Lower/Legs/Push/Pull → push/pull/legs), a "Heads up" sheet explains why and offers Keep it / Undo. Never blocks.
- **Today week strip:** Mon-Sun of the current week under the phase header (same cell styles as the Block calendar, tap a day for its session). The session subtitle says "planned for Wed" when the next session isn't planned for today. Block tab keeps the full calendar.
- **Editing exercises (Block tab + overview):** tap an exercise to change sets/reps, swap within its movement group, or remove it (confirm; a day keeps at least 1 exercise). Each day card has "+ Add an exercise" (browse by movement group). Both the swap list and the add sheet have "Not listed? Add your own": name + movement group. Custom exercises live in `S.custom` and are merged into `EX` on load (`loadCustom()`); lower/upper comes from the group, so weight jumps work.
- **Planning the next block:** "+ Plan your next block" under the Block calendar. "Start from": a fresh plan (goal, days 1–7), "Copy this block", or any saved block; then length, and every session's exercises (tap to swap/change/remove, "+ Add an exercise"; edits go to the plan only, Back returns to the plan sheet). Changing goal or days rebuilds a fresh plan. Stored as `S.nextPlan = {goal, days, weeks, src, block}` where `block` = `blockShape()` (goal, exp, split, weeks, trainDays, days with exercises). `editTgt="next"` + `EB()` point the edit/add/custom sheets at the plan instead of the current block. Shown dashed on the calendar from the Monday after this block's last session, with a "Next: …" bar (Edit). At end of block, "Start your planned block" (`startPlanned()`) builds it from `block` (overview first; plan is cleared on "Start week 1"), "Repeat this block instead" = old Start next block.
- **Bottom bar (Today):** one floating bar above the tabs (`#restbar`, `paintRest()`): Finish (with sets done, e.g. "Finish 3/15") while a session is on Today; while resting it also shows −15 / the countdown (tap to skip) / +15. Other tabs show only the timer. `barFinish` is set by `todayBody()`; buttons are rebuilt only when the bar's state changes so taps aren't lost mid-countdown.
- **Session done pop-up:** eyebrow "Session X of Y done", a rotating headline (`CHEERS`, never the same twice in a row; "First session done!" the first time), stats line, "Better than last time" (`winsFor()`: weight up "40 → 45 kg", or same weight with more total reps "+3 reps"), then "Going up next time". Deload sessions show a recovery line instead of comparisons.
- **Block length:** recommended per goal (`GOALS[goal].weeks`), adjustable 3–12 in the Block tab.
- **The block advances by sessions completed, not by calendar.** Missing days never breaks it. Skipping a session counts as done (no sets saved).
- **One recommended split per days-per-week** (beginner and intermediate versions). No split picker. 1 day = Full body ×1, 2–3 = Full body (every muscle each session), 4 = Upper/Lower ×2, 5 = Upper/Lower/Push/Pull/Legs, 6 = Push/Pull/Legs ×2. 7 days = the 6-day plan + 1 planned rest day (explained on the overview). `TEMPLATES["3h"]` (upper/lower/full for intermediate hypertrophy) is kept but no longer used.
- **Saved blocks:** "Save this block to reuse later" at the bottom of the Block tab copies the current block's sessions + exercises into `S.saved` (saving again updates the same copy). Saved blocks appear under "Start from" when planning; they can be deleted there.
- **Swap for today only:** each exercise card on Today has a "Swap" button (hidden once a set is ticked). Same movement group, or "Add your own". Changes only the draft (`x.orig` keeps the planned key; card shows "Today only" + "Instead of …"). The sheet reminds users to edit the Block tab for a permanent change. Sets log under the swapped exercise, so its own history builds.
- **Warm-up sets (main lifts only):** `warmupFor(x)` works them out live from set 1's weight: start load × 8, ~50% × 5, ~70% × 3, ~85% × 1–2. Barbell lifts (`BARBELL`, gym equipment) start at the 20 kg bar; dumbbells/machines start at ~30%. Rounded to 2.5 kg (2 kg dumbbells). Steps below the start load, not heavier than the previous step, or within one weight jump of the working weight are dropped. No accessories, bodyweight, bands or power. Shown collapsed above the working sets ("Warm-up · 4 sets · optional"); ticks live in the draft only (`x.wuDone`, reset when set 1's weight changes) and are never saved as sets, so they never touch progress, volume or progression. No weight yet → "enter your weight to see it". Tip: `warmup`.
- **Demo videos:** every `EX` entry has `video:""` (custom exercises too). The why sheet shows "Demo video coming soon" when empty, or a "Watch the demo" link when filled.
- **Logging:** weight × reps per set only. Everything is reps-based (no timed exercises: plank/carry from old templates are swapped for dead bug / Pallof press / knee raise via `SUBS`).
- **Athletic goal:** one jump/throw first in each session, logged as reps only, no progression maths.
- **Progression (double progression):** all sets at top of range → +2.5 kg upper, +5 kg lower, +2 kg dumbbells, back to the bottom of the range. Two sessions under the bottom of the range → step back ~10%. Rep range changed → new weight via estimated 1RM (Epley). Deload sessions are ignored by history.
- **Progress tab is goal-aware (2–3 numbers):** strength/athletic = estimated 1RM on top 2 main lifts + sessions; hypertrophy = weekly volume + hard sets + sessions; general = sessions + full weeks; fat loss = main lifts held or up vs week 1 + sessions. Then one goal-specific chart card (below), "This block so far" (e.g. "Back squat 60 → 65 kg"), "Past sessions" and past blocks.
- **Progress charts (plain SVG, no libraries, `chartsFor(b)`):** x axis = block weeks (each session placed inside its week by `sessX`); deload weeks hatched on every chart with a "dip is expected" note; every chart has a tip (`chart_e1rm`, `chart_sets`, `chart_vol`, `chart_week`, `chart_held`). Pickers re-render without the page fade (`keepY` + `noAnim`); choices live in `chartSel`.
  - Strength/athletic: estimated 1RM line per main lift (Epley, sets ≤10 reps, best per session), lift chips (top 5). Headline "+X kg (+Y%) this block" = first session vs best. Athletic relative strength (e1RM ÷ bodyweight) waits for bodyweight tracking.
  - Hypertrophy: horizontal bars of hard sets per muscle for one week (week chips; defaults to latest non-deload week), 10–20 band shaded green, headline "X of Y muscles in range". Each set counts fully for one muscle via `muscleOf()` (Chest, Back, Shoulders, Biceps, Triceps, Quads, Hamstrings & glutes, Calves; Core not charted). Then "Volume per exercise": dropdown + line of sets × reps × kg per session for one exercise (never summed across exercises).
  - General: "Sessions each week" bars (dashed outline = planned, fill = done) + "X of Y exercises improved since week 1" (`improvedSince1`: best set, more weight or same weight more reps; deload ignored).
  - Fat loss: top-set weight of up to 3 main lifts as % vs week 1 (dashed 0% line), headline "X of Y held or up", plus the sessions-each-week bars.
- **Past sessions (History):** "Past sessions" row near the bottom of Progress opens a screen (`hist`), not a tab: newest first, grouped by block then week (date, session name, sets, volume; skipped shown). Tap one to see every set; "Edit" gives weight/reps inputs, "+ Add a set" (copies the last set of that exercise), delete a set (not the last one in the session), "Delete this session" (confirm; in the active block it moves the block back one session; a session in progress today is kept). Edits work on a copy (`histEdit`) and Save writes back to `S.sets`. Everything (progression, Progress, wins) reads `S.sets` live, so it recalculates; today's draft is rebuilt unless sets are already ticked.
- **End of block:** Today shows the summary ("What you built"), then "Start next block" (same plan, weights carry on) or "Change goal or days".
- **Every tip** = short plain-language text + "The science" reference. Tips explain, never block.
- Light theme only; Geist + Geist Mono; black pill buttons; warm paper colours. Big tap targets (52px set inputs and ✓). Tested at 390px wide.
- English only. Branding "by Brandon Chan" until an app name is chosen.

## Data model (localStorage key `pt_v05`, shaped for Supabase later)
```
S = { v:1, user, blocks[], sessions[], sets[], custom[], saved[], nextPlan?, draft, updatedAt }
custom   { key:"c_…", n, g, createdAt }   user-added exercises (future table: custom_exercises)
saved    { id, srcId, name, perWeek, savedAt, goal, exp, split, weeks, trainDays, days }   saved blocks (future table: block_templates)
user     { id, name, goal, days, exp, equip, createdAt }
blocks   { id, userId, goal, exp, split, weeks, startDate, trainDays:[0=Mon..6=Sun], pins?:{week:{dayId:date}}, setup?, status:"active"|"done", endDate,
           days:[{ id, name, ex:[{ id, key, main, power?, sets, lo, hi, rest }] }] }
sessions { id, blockId, userId, dayId, dayName, week, phase, date, startedAt, finishedAt, skipped }
sets     { id, sessionId, exKey, exName, main, power, lo, hi, idx, w, r }
draft    the session in progress (prefilled targets + what's been ticked). Becomes a session + sets on Finish.
```
Sync bookkeeping: localStorage `pt_sync` = {owner, pulled, cursor:{table:updated_at}, snap:{table:{id:hash}}, out:{"table|id":{t,id,row|del,at}}, failed[], err}. Signed-in user: `pt_auth`.

**Supabase mapping (`TO_ROW` / `FROM_ROW` in index.html):** blocks → `training_blocks` (exp→experience, startDate→start_date, endDate→end_date, trainDays→train_days, pins, days jsonb). sessions → `training_sessions` (blockId→block_id, dayId→day_id, dayName→day_name, date→session_date, startedAt/finishedAt ms → ISO started_at/finished_at). sets → `training_sets` (sessionId→session_id, exKey→ex_key, exName→ex_name, main→is_main, power→is_power, lo/hi→rep_low/rep_high, idx→set_index, w→weight_kg, r→reps; is_warmup always false). custom → `custom_exercises` (key→id, n→name, g→movement_group). S.user → `profiles` (name, goal, days→days_per_week, exp→experience, equip→equipment) and `profiles.extras` = {saved, nextPlan, since}. user_id and updated_at are set by the database. Supabase project "S&C Client Dashboard" (shared with the coaching portal; region ap-southeast-1). Don't change tables or security rules from here: Brandon handles those.

## Code map (inside index.html `<script>`)
- `EX`: ~43 curated exercises with movement group `g`, `video` (demo link, empty for now), `lower`, `bw` (bodyweight), `power`, home `alt` names. `GROUPS` lists the movement groups.
- `CUES`: one cue per movement group (drafts for Shoulders, Arms, Legs (isolation), Power were written new; Brandon to rewrite all in his voice).
- `SPLITS`, `TEMPLATES`, `templateFor()`: session templates (from v04).
- `GOALS`: sets/rest per goal, exercises per session (`maxSlots`), default block length. `REPS` + `repsFor()`: rep ranges per goal × experience.
- `PHASES`, `phasesFor(weeks)`: the Build/Push/Deload wave.
- `TIPS`: tip text + science reference (from v04, trimmed; `push` is new and reuses existing references).
- `buildBlock()`: template × goal dose → a block.
- `pos(block)`: where the user is (session count → week, day, finished).
- `historyFor()`, `progressFor()`: the progression engine. Returns weight, rep targets per set and the one-line `why`.
- `WD`, `DEFAULT_DAYS`, `daysOf()`, `plan()`, `calendarHTML()`, `calDaySheet()`, `daysSheet()`, `dayPicker()`: training days + calendar. `nextDayIndex()` (which session is next), `moveSession()`, `backToBack()` + `regions()`, `clashSheet()`, drag handlers (`drag`, pointer events): moving sessions. `renderOverview()`, `startBlock()`, `redoAnswers()`: the block overview.
- `getDraft()` + `draftEx()`: builds/returns today's session with prefilled numbers. `todaySwapSheet()`, `todaySwap()`: swap for today only.
- `blockShape()`, `freshShape()`, `npBlock()`, `planNextSheet()`, `startPlanned()`, `saveBlock()`: planned and saved blocks.
- `chartsFor()`, `lineChart()`, `weekBars()`, `muscleBars()`, `seriesBy()`, `muscleOf()`: Progress charts.
- `render()` → `renderOnboard`, `renderToday` (+ `exCard`), `renderBlock` (+ `editSheet`), `renderProgress` (+ `liftLines`, `blockSummary`, `blockDone`).
- `warmupFor()`, `warmHTML()`: warm-up sets.
- `tick()`, `finishSession()`: logging. `startRest()`/`paintRest()`: rest timer (beep + vibrate at 0).
- `renderHistory()`, `renderHistSession()`, `histSave()`, `histDeleteSession()`, `afterHistChange()`: past sessions.
- `SB_URL`, `SB_KEY`, `auth`, `initAuth()`, `onSignedIn()`, `signIn()`, `signOut()`, `renderWelcome()`, `IS_LOCAL`: account.
- `SY`, `syDiff()`, `syFlush()`, `syPull()`, `applyRow()`, `applyProfile()`, `syncNow()`, `syStart()`, `localRows()`, `TO_ROW`/`FROM_ROW`, `syncLabel()`/`paintSync()`: sync. `.claude/mock-sb.js` (not on GitHub) is an in-memory Supabase stand-in for testing sync in the preview.
- `openSheet()`, `tipSheet()`, `whySheet()`, `settingsSheet()`, `askConfirm()`: bottom sheets.
- `loadDemo()`: 3 weeks of fake sessions in the current block. `nextBlock()`: copy the plan into a new block.
- `ACT`: all click actions, wired through `data-act` attributes.

## "Later" list (parked on purpose; Brandon wants many of these back, one at a time)
- Calendar: planning more than one block ahead (one planned next block is built)
- Automatic week planner (spacing heavy days)
- Block timeline / history of blocks as a visual
- Recovery checks and readiness check (sleep, energy, soreness)
- Session RPE and session load
- Bodyweight tracking (7-day average). Fat-loss Progress and athletic relative strength (e1RM ÷ bodyweight) would use it.
- Bigger exercise library with coaching cues (custom exercises are built)
- Left/right (unilateral) logging
- Dark mode toggle
- Demo-data tools beyond the single "Load demo data" button
- Split picker (multiple splits per days-per-week)
- More phases (Learn, Accumulate, Overreach, Peak, Sharpen)
- Timed exercises (plank, carries)
- Add/remove a set during a session
- Session length setting
- Malay / Chinese language toggle
- Rest timer on the lock screen: optional "Use my phone's Clock timer" via an Apple Shortcut (iPhone) / Android timer intent (needs testing on a real phone). Real Live Activities and offline notifications need a store app (wrap with Capacitor: Apple US$99/yr, Google US$25 once).
- Coach view. (Google sign-in, sync, home-screen install and offline opening are built.)

## Open questions for Brandon
1. Who are the first 10 users?
2. What should users feel when they finish their first block? (Shapes the end-of-block summary.)
3. Fat loss without bodyweight tracking: keep "lifts held" for now, or add one simple bodyweight entry for that goal only?

## Known quirk
- Hypertrophy "Weekly volume" and the volume-per-exercise chart can dip right after a weight jump (reps reset to the bottom of the range). Expected with double progression; the `chart_vol` tip explains it.

## Working with Brandon
Brandon has little coding experience. Explain changes in plain language, keep the setup simple, and avoid steps that need a lot of terminal work unless you guide him through them. Build in small steps and tell him how to check each one in the browser.
