# Orchestration History

> Append-only archive for `STATE.md`. **No tick reads this file** — it exists so `STATE.md` can
> stay near its line budget without losing anything. Content lands here **verbatim** (per
> PLAYBOOK step 7), newest first — each tick's entry is prepended right below this header, ahead
> of everything already here. Nothing is ever edited or deleted once it lands.
>
> Read this when you need to know *why* something was done a particular way and `DECISIONS.md`
> doesn't carry the working. Otherwise you don't need this file.

---

**Session 2026-11-29 (#607 → #609, shipped; #610/#611 filed).** Owner reported the screen sleeping
during workouts and, in the same conversation, asked for an energy-saving idle view instead of
always-on-at-full-brightness. Diagnosed first: `useWakeLock` already exists and is correct (the
Wake Lock API cannot override a manual power-button press, by spec — TimerBar's `🔆 Screen on`
pill is the way to confirm the lock is actually held); nothing to fix there.

- **#607 filed directly via the GitHub REST API**, not `scripts/create_issue.sh` — this kind of
  session has no GraphQL access at all, confirmed empirically (`gh repo view`/`gh project view`
  both 403; plain REST works fine), and Projects v2 has no REST surface to fall back to. Logged as
  a standing environment gap in `STATE.md`, not an #607-specific one — it'll recur for the next
  issue an interactive session creates.
- **UX "feature" review** (`ux-flow`/`ux-visual`/`ux-mobile`, run by a subagent lacking its own
  dispatch tool, so it did all three passes itself rather than in parallel — flagged honestly in
  its own report) found real risks before any code existed: a toast could visually fire through
  the blackout unless the overlay out-ranks it in z-index, the existing rest-over flash cue needed
  threading through, and the scope needed narrowing from "any inactivity" to "only while resting"
  so it wouldn't blank exercise notes someone's reading.
- **Implementation dispatched with worktree isolation** (a lesson from earlier in this same
  session: the *first* subagent dispatch, for the feature review, ran in the shared checkout and
  left an incidental `package-lock.json` diff from its own `npm install` — harmless, but confirmed
  the isolation rule in `GUARDRAILS.md`/`IMPROVEMENTS.md` is there for a reason). Shipped as PR
  #609: `useIdleScreen` hook (8s threshold, resting-gated, input/modal-aware, swallows the waking
  tap so it can't also fire a control underneath), `IdleScreen` component, z-index above `.toast`,
  740 tests, verified live in a real browser at every round, not just by the suite.
- **UX "change" review on the built PR** found a real High-severity-sounding claim that turned out
  **false on live verification**: `ux-visual` reasoned from source that the idle clock would
  inherit the wrong font (Inter, not JetBrains Mono), since `.rest-clock` itself sets no
  `font-family`. It never checked computed style. `.timer-bar` sets `font-family: 'JetBrains Mono'`
  at the container level, inherited by `.rest-clock` as a descendant; `.idle-screen` is a
  `position:fixed` overlay outside that subtree and so needs its own explicit override, which the
  code already had. Caught mid-fix, before pushing, by checking computed style in an actual
  browser rather than trusting the review's inheritance analysis — exactly the "a claim needs
  verification, not just trusting" discipline this file's own 2026-10-03 entries are about,
  just this time inside a review instead of a merge. Two other findings from that pass *did* hold
  up and were fixed: the idle clock inherited a responsive font-size shrink meant for the cramped
  timer bar (opted out explicitly), and idle collapsed REST/PAUSED/GO to one color, losing the
  "this moment is different" signal right when rest ends (restored, dimmer than the live bar's
  own accent so it isn't a flash against true black).
- **The automated opencode review skipped this round** (both free models ended without a JSON
  verdict), which by this repo's own standing rule makes a manual pass mandatory. Ran `code-review`
  at high effort against the full diff — first attempt silently reviewed the wrong attached repo
  (a session-level gap already logged in `IMPROVEMENTS.md` from 2026-08-30/2026-09-09; still not
  fixed upstream), re-ran with an explicit path + diff range per the known workaround. Found four
  more real issues, verified against source: the swallow-click guard isn't gesture-scoped (and this
  one came with a working reproduction, not just reasoning); the activity listeners run non-passive
  for the whole rest period, not just while idle; nothing marks the covered controls `inert`, so
  assistive tech can still reach them through the overlay; and idle duplicates a per-second timer
  the live bar already runs. None judged severe enough to hold up a well-tested, twice-reviewed
  merge for — filed as #610 (the swallow/listener tuning, needs an owner call on the
  battery-vs-interruption tradeoff plus on-device latency measurement, neither available here) and
  #611 (the `inert` fix and the duplicate timer — both real, both sized for their own PR rather
  than a tack-on at the end of an already-long review cycle).
- Merged `6b0666d`. Not yet deployed — this was a single feature slotted alongside the mobile-parity
  work above, not a deploy-boundary tick.

---

**Session 2026-10-25, later (contract tests, then paused).**
- Merged #581: the app's real API client, auth store and workout store run against the real backend on a throwaway database (`mobile/src/contract/contract.test.ts`, `.github/workflows/mobile-contract.yml`, one shared `scripts/set_dev_password.py`). Two independent reviews (engineering, security); the review bot produced no verdict (all four free models ended without JSON). Mutation-checked locally (not repeated by CI): renaming the backend session cookie fails 6 of 8.
- Owner paused the rest of the verification path: the mobile app moves to its own project and the work continues after the split. #559 carries the resume list and the list of pieces coupled to this repo; STATE "Needs owner" carries the two decisions for the split.

---

**Session 2026-10-25 (mobile verification path, #559).**
- Researched how an agent can verify the Expo app without Xcode (EAS cloud simulator is a gated preview, iPhone automation needs Xcode in every route found, MSW does not run under jest-expo without a growing transform list). Findings and the ordered plan are in #559.
- Merged #557 (mobile CI job, Jest + React Native Testing Library with a fake API, testIDs, `mobile/AGENTS.md` fixes) and #579 (`scripts/mobile_drive.sh`), each after two strict review rounds (engineering and security). The review caught a tracked `enabledPlugins` line for the Expo plugin, which would start a remote MCP server for every contributor of a public repo; it was removed and the plugin stays enabled per user.
- Drove the app on the owner's physical Android phone over USB with `agent-device`: login, start a workout, log a set, rest timer, against a throwaway backend (never the real database). Expo Go on the phone was SDK 54 and refused the SDK 58 app until updated from the Play Store.
- Not done: contract CI job, Maestro flows, iPhone manual checklist, `eas init`, Apple membership (all in #559).

---

**Tick 2026-10-25 (#552 extra logging 1/3, backend).**
- Merged PR #566 (`b98547b`, squash, green CI). `workout_day` "extra" skips the plan-day check and has its own open-session slot beside the planned one; create and reopen apply the rule per kind, merge import accepts it, a new plan day cannot take the key, and the AI plan export prompt names it. No schema change. 538 backend tests pass; 10 of the 11 new ones failed first.
- Bot review (`cohere/north-mini-code:free`) posted a "critical": planned sessions could overlap. False; planned days share one slot as before and `test_planned_start_still_409_when_planned_open` asserts it.
- Deployed from the shared checkout (detached at `origin/main`, branch restored afterwards) because `deploy.sh` needs the gitignored `AGENTS.local.md` and a worktree has none. `/api/health` reports `b98547b`. Not driven behind the login.
- Unblocks #553 (frontend).

---

**Tick 2026-10-24 (#522 mobile Home parity).**
- Merged PR #558 (`210cf4b`, squash, green CI including the new mobile CI job). Mobile Home now has the recovery port, home logic, four components and a resume banner with a two-step discard. Local checks: mobile tests 123 + 3, tsc and lint clean; the recovery port equals the web originals on a recorded recency response (19 comparisons).
- Seen on Expo web in Chrome next to the PWA at 390 and 320 px for every plan state, plus the "Choose another day" link before merge. Not seen: the phone check, larger text sizes, a few toasts (`DECISIONS.md` 2026-10-24 later). The ux-visual, ux-flow and ux-mobile rubrics were run by hand because the step had no subagent tool; the bot review was skipped for the free-model limit, so the two orchestrate-tick code reviews stood in. One merge conflict with #557 in `home.tsx` was resolved with a merge commit, no force-push.
- Deploy skipped: the PR touches only `mobile/`, and `git diff 8653fc8 origin/main -- backend frontend Dockerfile scripts/bootstrap_owner.py` is empty; live `/api/health` stays `8653fc8`.
- Open gaps for the next mobile Home work: no Edit plan pill or Export my data entry (Edit plan belongs to #527, export has no issue); `QueryClient` keeps 3 retries so a failing `/sessions` shows the skeleton for about 11 s; literal sizes outside the tokens file, mostly copied from the PWA.
- Improvements logged: five `[local]` entries (mobile preview recipe, subagent-less review step, branch-behind-main note, mobile-only deploy check, long `gh pr checks --watch`). Not yet turned into PRs.
- Cost (output tokens per stage): reconcile 0, pick 6468, claim 258, execute 87363, review 54948, ship 18595, deploy 2981, tail 0.

---

**Docs reconcile 2026-10-24 (home-branch wording removed from PLAYBOOK).**
- PLAYBOOK steps 1 and 2 and the "Claiming work" section had told a tick to read STATE, GUARDRAILS and DECISIONS from the home branch, `claude/workout-tracker-backlog-bu9qnw`, and to push claims straight to it. The branch was retired on 2026-10-11 (`DECISIONS.md`), so they now read from `origin/main` and claim through a short-lived branch and PR.
- Incidents the removed text cited: on 2026-09-05 two ticks read `main`'s `DECISIONS.md`, found no standing approval and reported the accounts chain blocked, although the approval sat on the home branch (a merge conflict exposed 28 commits `main` had not seen). On 2026-09-13 PR #175 and two `copier update`s put policy into `main`'s PLAYBOOK and GUARDRAILS that never reached the home branch, and a first reconciliation that adopted `main`'s files wholesale reverted three home-branch refinements. Both were symptoms of two diverging sources, which one source on `main` removes.
- The PLAYBOOK also said never to open a PR from the home branch, because merging it with auto-delete on would delete the branch that carried the claims. With no home branch that risk is gone.

**Tick 2026-10-24 (#535 review poster, kapekost-web half).**
- Merged kapekost-web PR #119 (`ed24caa`): the same change as #547. A critical or major finding blocks only when its line is on the diff and its snippet is in that file's patch; the review prompt gained the snippet field and AGENTS.md says so. Reviewer tests 164 passed (160 before, 6 new or changed failed first). Application CI on main for that SHA is green and kapekost.co.uk returns 200. There is no host deploy for the script, so merge on green is the end state.
- The bot review was skipped (free-model daily limit), so the staff-engineer pass on the head commit stood in. #535 is now done in both repos.
- Cost (output tokens per stage): reconcile 5701, pick 11765, claim 278, execute 5347, review 6643, ship 2402, deploy 3164, tail 0.

---

**Tick 2026-10-24 (#535 review poster, workout-tracker half).**
- Merged PR #547 (`957655c`) and deployed it (`/api/health` reports `957655c`; no schema change, no backup taken). A critical or major finding now blocks only when its line is on the diff and its snippet is a substring of that file's patch; otherwise it is listed under Deferred with its original severity and counted as minor. With no PR file list nothing blocks. The review prompt gained the snippet field only. 163 reviewer tests passed, actionlint clean.
- The bot review was skipped (free-model daily limit), so the controller read the full diff. Its two follow-ups were already answered: the snippet has a minimum length and the PR body says Refs #535. The kapekost-web port is still to do, so #535 was reopened after the checkpoint closed it.
- Housekeeping: reopened #522 (closed by the plan-only tick), commented on #422 that the backup strategy review is a decision request, merged PR #546 (STATE and IMPROVEMENTS only). Open PRs #520 and #541 claim a live SHA of `d00803d` that STATE did not carry; left to their owners.
- Cost (output tokens per stage): reconcile 7114, pick 16988, claim 298, execute 9840, review 10643, ship 2724, deploy 2802, tail 0.

---

**Tick 2026-10-24 (#522 mobile Home, plan only).**
- Merged PR #544 (`cce0a66`): plan `docs/superpowers/plans/2026-10-24-mobile-home-parity-522.md` (197 lines), linked from the Issue body, UI recommendation on the Issue. #422 not resumed: another session's review says the skip-when-unchanged flow works on the host and the daily-cron-or-manual choice is the owner's, so no manual backup this tick. #522 is mobile-only.
- The plan reads "day cards" as the web Home behaviour (the web Home has no day-card list). It leaves out the Edit plan pill (route is #527) and the Export link (needs a file-share module and its own Issue). Both flagged on the Issue for the owner to overrule.
- The bot review was skipped on #544 (free-model daily limit); the plan's claims were checked against source by the planner and the docs-only PR merged on green. `/ux-review feature 522` was not run (no Agent tool in the subagent); the owner can rerun it before execution.
- Cost (output tokens per stage): reconcile 4766, pick 11024, claim 300, execute 19859, tail 0.

---

**Tick 2026-10-24 (#422 daily backup, skip when unchanged, keep newest 2).**
- Merged PR #542 (`72c04df`). `backup.sh` puts a content fingerprint in each snapshot name, skips when the newest matches (`local: skipped (unchanged)`), keeps the newest 2, and the stale threshold is 2 days. Backend 517 passed; new `test_backup_status.py` 11 passed, run against the real script with docker and rclone shims. A manual host snapshot was taken with the old script.
- Review caught a real bug: a failed `docker cp` could leave a truncated file carrying the current fingerprint, so later runs reported a healthy skip. Fixed by copying to a `.part` file and removing it on failure. The changelog check went red twice on a stale PR body; fixed by re-saving the description.
- Not done: deploy was denied by the auto mode classifier, so the schedule is not installed and no scheduled run was confirmed. Non-blocking review items left: orphaned `.part` after a kill, local-time snapshot names, no lock, stale `REMOTE_KEEP_DAYS` comment. Issue #422 was auto-closed by the PR and reopened for the host steps. Housekeeping: #537 closed as a duplicate of #538. Skipped: #417, #419 (device, Apple account), #431 (other session), #522 (possible live session, needs phone check).
- Cost (output tokens per stage): reconcile 4783, pick 15224, claim 2324, execute 26235, review 34027, ship 13736, deploy 2850, tail 0.

---

**Tick 2026-10-23 (#269 sync to kapekost-web).**
- Merged in kapekost-web: #114 (squash `91b6e12`). Its reviewer was a copy from before severity states, the diff builder and the poster-owned verdict check, so the port was a resync, not a patch: `post_review.py` as is, `review_input.py` adapted to its layout, the workflow re-based on this repo's with its own differences kept (private-repo checkout, Dependabot gate instead of the owner gate, Next.js prompt note, its action pins), 157 tests run in its `ci.yml`. A plain three-way merge of the three #269 PRs gave a hybrid (new poster, old prompt schema); it was caught by diffing the result against this repo's workflow, and it also silently dropped the `BASE_REF` env line.
- Behaviour change there: the reviewer can now post `APPROVE` (strictly clean) and `REQUEST_CHANGES`; it posted only `COMMENT` before. Stated in the PR and its `AGENTS.md`.
- security-ai-reviewer: no critical or high findings. Applied there: symlinks deleted before the builder writes into `.review-input`, `package.json` and `next.config.*` ranked with source. Of these, only the symlink order applies to this repo's workflow and is not done here; `package.json` ranking was specific to kapekost-web's `classify()`. The poster's "approvals are off" comment is accurate here (the Actions approve setting is off per `AGENTS.md`) and may be stale only in kapekost-web's copy, where the setting was not checked.
- Live check: `/api/health` read `2ce2216` through the Tailscale address. `AGENTS.local.md` stays denied to agents; the host was reachable from the allow list without it.

---

**Tick 2026-10-24 (second part: first phone test, parity decision, #530 deploy).**
- The owner ran the app on an iPhone in Expo Go. First finding: a logged-out launch opened on "This screen doesn't exist" (`/` was Home inside the hidden `(app)` group). Fixed in #518 (a root route that redirects). Then the running preview crashed: the preview worktree was gone after the merge of #518 (every merge from a worktree this session left it gone; the mechanism was not traced), under the running Metro. Nothing was wrong in the app code. The preview now runs from a detached checkout.
- Owner: too minimal, nothing like the web app. Chose full parity. Issues #521 to #529 created with `create_issue.sh` (`ready`, on the board), #521 claimed with PR #531 open. See `DECISIONS.md` 2026-10-24 for the order and the verification rule. The app renders in Chrome with `web.output: single` (a web-only session store is needed to get past Login); this was verified on a probe only and is part of the #521 work.
- Free disk went from 4.3 GB to 34 GB (Docker build cache and unused images, npm, Playwright, uv and Homebrew caches, two installers). The Claude desktop app's 11 GB of VM images were left. No iOS simulator: only the Command Line Tools are installed.
- Deployed `a85361f` (#530, the sticky-bars fix by another session) on the owner's go-ahead, from the shared checkout: backup `ok` locally and off-site, `/api/health` reports `a85361f`, no schema change. The checkout was switched back to its docs branch afterwards. Not verified on a real iPhone; laptop-side health at the Tailscale address still times out.
- Reviewer prompt change (what is out of scope, `limits` only for the unexpected) merged as #514 and kapekost-web #116 by another session; whether the `.review-input` read failures stop was still unverified (the #518 review still reported them).

---

**Tick 2026-10-24 (#459 audit, mobile #413 to #416 and #418).**
- #459 closed. 38 merged PRs had a bot CHANGES_REQUESTED since 2026-09-23 (the 11 named plus 27): 29 fixed or answered in-thread, 3 had no reply and now do (#312, #391, #238), five small gaps are in #495. The audit agent's claim that #300 had no reply was wrong (the thread has replies and a fix) and nothing was posted there. No PR contradicts DECISIONS.md. Not verified: #238's `opencode.json` and `.gitignore` points, the #391 deferred note, whether the workout-science review confirmed the #435 cue.
- Merged in `mobile/`: #494 (#413 auth flow and Login to Home, `Stack.Protected`, store reset on logout; staff-engineer-reviewer found no Critical or High, its fixes landed), #496 (#414 exercise list and detail), #497 (#415 active workout, zustand store, idempotent set client ids, resume on a 409), #498 (#416 rest timer from an end time), #499 (#418 haptics after a saved set, keep-awake for the life of a workout session). The template tabs, modal and components are gone, which cleared the two `tsc` errors. 64 tests run with `npm test`; `expo lint` and `tsc` are clean.
- Verified against a real throwaway backend with the real client and stores: login, restore, logout and a replayed old credential (#413); the plan fetch (#414); start, the 409, resume, a repeated set post and finish (#415).
- Not verified: any `mobile/` screen on a device or simulator (the web dev server in this setup serves no client script), haptics and keep-awake on a device, Android's cookie jar with `credentials: 'omit'`. `mobile/` has no CI job. The bot review was wrong or empty on most of these PRs (false BLOCKING on #494, #497, #498; nonsense CLEAN on #496, #499); each block was answered in the thread against the branch.
- Still open: #417 (notifications, needs a device or simulator) and #419 (EAS config, iOS needs the owner's Apple account). Nothing deployed; the live health check timed out again, so live was not re-confirmed.

---

**Tick 2026-10-23 (#269 item 7, mobile #410 to #412).**
- Merged: #486 (symlinks removed before the input builder writes, with a workflow-text test), #487 (reviewer model order, item 7 of #269) and kapekost-web #115 (the same order, sync rule). Order, free models only: private endpoints first (`data_collection: deny`), then the same models again under `open/<id>` keys with no privacy option. security-ai-reviewer found no Critical or High; its two wording findings were fixed. The `open/` tier ran on #487 (exit 0, no verdict), so the `id` override works with opencode. Resolves the owner item "CI reviewer model fallback policy".
- Merged: #489 (#410 Expo bootstrap in `mobile/`, lint clean, dev server serves), #491 (#411 tokens, `ThemedText`, root providers; computed color and size read in Chrome on the web build), #492 (#412 API client with the `wt_session` cookie in SecureStore). #492 is auth-adjacent and client only; staff-engineer-reviewer found no Critical or High, and its fixes landed before merge (Max-Age clear with a comma in `expires`, a stale 401 racing a new login, timeout until the body is read, redirects refused, https required outside dev builds). 14 unit tests run with `npm test` in `mobile/`.
- Not verified: the mobile app on a device or simulator (Set-Cookie read and hand-set Cookie header with `credentials: 'omit'` on React Native, especially Android); `mobile/` has no CI job, so `npm test` runs by hand; `tsc` shows two errors in the template's `components/Themed.tsx`. The live health check at the Tailscale address timed out four times from this session, so live `2ce2216` was not re-confirmed this tick.
- The bot review was skipped on #487 and #489 (no verdict from any model) and cited lines that do not exist on #492; none of these gated a merge. Free-model verdicts stay unreliable.
- Nothing deployed: docs, CI and `mobile/` only.

---

**Tick 2026-10-23 (#269 PR 1).**
- Merged and deployed: #477 (squash `f0c4cd5`), PR 1 of the #269 plan. Adds `scripts/review_input.py` (input builder with a size budget and `coverage.json`) and a Coverage line in `scripts/post_review.py`; partial coverage now posts a comment instead of approving. Dormant until PR 2 wires it into the workflow. Live `/api/health` is `f0c4cd5`; no app change, no schema change, no extra backup.
- Review caught two real defects, both fixed before merge: a failed `git diff` exited 0 with an empty 0-of-0 coverage, and `read_coverage` truncated large files and lost the partial flag. security-ai-reviewer could not be launched from the tick; the tick review stood in as the staff-engineer pass. Hand run on the #267 range: 59,683 bytes, 33 text files plus 17 binaries match `git diff --stat`.
- Cost (output tokens): reconcile 5105, pick 17410, claim 346, execute 21629, review 21631, ship 3065, deploy 9814, tail 0.

---

**Tick 2026-10-23 (#466 process gaps).**
- Merged: #474 (squash `4179ed6`). Adds the peer-approval guardrail, a non-fatal `ssh-add -l` warning in `deploy.sh` with an AGENTS.md note, review-bot and worktree friction entries, and owner items in STATE. Docs and a deploy.sh warning only, so no deploy; live stays `1bc08a8`.
- No local branch was deleted: 13 do not contain `main`, none made by the session, so they are reported in STATE for the owner. Dependabot #405 was told to rebase and its checks now pass; it still needs review. #406 to #409 were already merged.
- Neither Codex (usage limit) nor OpenCode (free-model daily limit) gave a verdict on #474. The tick review found the branch list in STATE had a wrong count and names; it now points at the command.
- Cost (output tokens): reconcile 6304, pick 8832, claim 1001, execute 14557, review 9197, ship 2158, deploy 1902, tail 0.

---

**Tick 2026-10-22 (#269 plan).**
- Merged: #470, the plan for #269 items 3 and 5 (big diffs, re-review cost), linked in the Issue as **Plan:**. Two PRs: input builder plus poster coverage line first (dormant), then workflow wiring and prompt. No app change, nothing to deploy; live stays `9225cf8`.
- The plan records a latent bug: after a skipped review the next push is diffed from the skipped commit, so that push's changes go unreviewed. The history job should pick the last bot review that carries the round marker.
- Housekeeping: coach tickets #444 to #455, #459, #466 added to the board as Todo; #445, #446, #448 bodies updated to the coach decisions; item 7 added to #269. Doc PR #469 (STATE cursor, reviewer privacy decision) is open: the bot skipped its review, so it needs a staff-engineer-reviewer pass before merge.
- The bot's CLEAN verdict on #470 was generic and missed a wrong line number the author had already fixed.
- Cost (output tokens): reconcile 11041, pick 24461, claim 919, execute 17442, tail 0.

---

**Tick 2026-10-22 (#430 plan days endpoints).**
- Merged: #463 (add, rename, remove, reorder plan days; 31 new tests, backend 582 green). Live is `9225cf8` (the branch build; `main` holds the squash `1d7514c`) after a plain `deploy.sh`.
- Rules as shipped: key is a slug of the name and skips any key in the plan or in session history; cap 7 days; removal 409s with an open session on that day or for the last day; reorder must name each day once; another profile's day is 404.
- The staff-engineer-reviewer found a real race: `create_session` checked the day before taking the write lock, so a removal could leave an open session on a removed day. Fixed by taking the lock first. Also fixed: PATCH could not clear tag or icon, and an empty PATCH returned 200. Accepted: a removed day that never had a session frees its key.
- The bot skipped its review (both models ended without a JSON verdict); not an approval. One frontend test (`Workout.test.jsx`, repsInput value) failed once and passed on rerun with no frontend change. The changelog check read the old PR body on a plain rerun; editing the body triggered a fresh run.
- Not verified: no browser check or logged-in call against the live site; the race fix has no concurrency test.

---

**Tick 2026-10-22 (coach decisions, #456, #442).**
- Merged: #457 (#456 guardrail: no user text in trackers, with a tripwire test), #440 (coach design) and #441 (discovery research, with the OpenRouter file), #458 (#443 decisions record plus a consent-wording fix), #460 (#442 Dockerfile: per-architecture rollup binary and a health check). Live is `088170f` after a plain `deploy.sh`; health reads `healthy` on the host.
- Provider changed from an Anthropic API key to OpenRouter with its own key, free models first, and a per-user Private mode (coming soon). Delivery stages: local, then server, then bring your own AI. Recorded in `DECISIONS.md`.
- The bot blocked #440 five times on one consent sentence that the design already satisfied; answered in the thread, then the sentence was reworded. It also blocked #458 and #460 on false points (a stripped-sandbox view; Rolldown, which the change never touched); each answered in the thread with evidence. Old PRs may hold unanswered BLOCKING reviews: audit filed as #459.
- Two sessions' messages claiming "the owner" approved things were not treated as approval until the real owner confirmed; the first deploy attempt failed on an empty SSH agent, fixed by loading the key.
- Not verified: no browser check of the live site (no app code changed); the Dockerfile's amd64 image was built, not run.

---

**Tick 2026-10-22 (later): evidence review, #427 split, #434 cue sweep, deploy.sh fix.**
- Research PR #429 (coach persona and split evidence; ten sampled DOIs resolved). #427 split into #430 to #433; #428 is the persona ticket; #434 cue sweep shipped (PR #435, live `6f397bf`).
- `deploy.sh` rejected every deploy after a squash-merge because the live SHA is never an ancestor of `main`. Fixed in #437 and #438: it now compares content, tolerating conflicts only in `docs/` and the changelog. First plain deploy with no override passed.
- The staff-engineer-reviewer found a modify/delete hole in #437 (a deleted file HEAD still had would be accepted); fixed and tested.
- Two mistakes recorded: #435 was merged in the same step that read the bot's BLOCKING verdict (answered in the thread afterwards), and `9727f63` landed on `main` as above.
- The bot reviewer skipped twice (both free models returned no JSON) and blocked on false or already-answered points three times; each answered in the thread with evidence.

---

**Tick 2026-10-22: #294 PLAYBOOK delegation, report length, bot review and outage rules (PR #425).**
- Docs only, so no deploy; live stays `d463748`. Squash-merged as `cb97d83`.
- The bot review was skipped (both models ended without a JSON verdict), so the diff was read by hand. The review job ran, so the OpenRouter key works.
- Resolved owner items: the limited OpenRouter key and closing kapekost-web#92 are both done.
- Open follow-up: the agent-scaffold copy (agent-scaffold#6) needs the cross-repo credential GUARDRAILS names.

---

**Tick 2026-10-21: split #201 (React Native app) into #410 to #419.**
- #201 was XL with no effort label and a Phase 1 plan that said "Closes #201". Split into ten ready children (effort S or M) via `scripts/create_issue.sh`, all on the board as Todo; #201 commented and closed as split.
- #413 (auth flow) is flagged for security-ai-reviewer or staff-engineer-reviewer review (2026-10-12 decision); session auth is a cookie, so a backend auth change there needs a fresh approval. #419 (EAS builds) may need the owner's Apple account.
- Offline-first from the spec's "Why" has no acceptance criterion and is uncovered.
- Housekeeping: #398 to #403 added to the board as Todo.
- Cost (output tokens): reconcile 0, pick 6593, claim 251, execute 7540, tail 0.

---

**Tick 2026-10-18/19 (three ticks, archived late): copy sweep, #340/#350, PB comparison, #221.**
- 10-18: #390 copy sweep (#388) deployed as `e460fde`; #391 spec for #389 (opt-in, anonymous). Expert passes were source-only because the Chrome extension was down.
- 10-18: #393 Finish confirm tap (#340) and #394 Wave 4 (#350), deployed as `e35084c`, checked at 390px and 320px with mocked data only.
- 10-19: #396 plan for #389. The bot's BLOCKING had no findings (it could not read the diff); answered in the thread and merged docs-only. The plan follows the spec (ordered values, no rank labels) where DECISIONS says "anonymous ranks".
- 10-19: #397 serves `prompt_template` from `/api/plan/export` (#221). Merged, not deployed (backend only); ships with #223. A stale `blocked` label on #221 and #223 was removed.
- 10-20 audit: #221 closed; the six #177 follow-ups filed as #398 to #403; `docs/CHANGELOG.md` backfilled.

---

**Tick 2026-10-17/18: #177 shipped (parts B and C, PRs #381 and #382, `cfc6211`).**
The plan editor is complete on `main` and not deployed: `POST /api/plan/reset`, a 37-entry
exercise catalog served by `GET /api/plan/catalog`, and a Plan page (Edit plan on Home): edit
sets and reps, swap an exercise, reset to recommended, blocked while a workout is open. #381 fixed
a CI-only failure (a module-level `import main` in a test ran `init()` against `/app`; passed
locally only because the sandbox is root). #382 was built by a Haiku-tier subagent (opencode is not
installed in this environment) and reviewed by me, a code reviewer and separate UI and UX reviews of
phone-width screenshots, each finding checked against the code. Codex then found three real races in
the active-session code, all in the same area: the page trusted "no open workout" before the read
answered, `ready` was not reset on a profile change, and a late read from the previous profile could
satisfy readiness. Root cause fixed in `activeSession.jsx` with a per-profile generation. Codex hit
its usage limit on the last commit. Friction: `gh` token invalid so no board rank and no
`create_issue.sh`; `task_cleanup.sh` only knows `issue-<n>` worktree names; my own `pkill -f` pattern
matched its own shell. Follow-ups not filed as Issues for that reason: see STATE.md.

---

**Tick 2026-10-16: #222 shipped (PR #379, `e9c49f6`), part A of the #177 plan.**
`POST /api/plan/update` is on `main`, backend only, not deployed. The queue in STATE.md was stale:
#197/#345/#196 (PR #354), #339, #341-#344/#348/#349 and #171 were already closed. Removed the stale
`blocked` label from #222 and #220 as the plan said. The route was written by a subagent, then
reviewed read-only; review fixes: `yt_url` must be https, tests for the per-profile `add` duplicate
check and a lone surrogate (pydantic already rejects it). Own probe found explicit `null` on `name`
or `sets` returned a 500; now a 400 with regression tests. 481 backend tests pass. The opencode
bot posted CHANGES_REQUESTED with two blocking findings, both false (`GET /api/plan` is in `GATED`
at `test_auth.py:480`; `main.py:156` is migration SQL); answered on the PR, then merged. Codex hit
its usage limit and reviewed nothing. Friction: `gh` token invalid in this session, so the board
rank could not be read and `task_cleanup.sh` only knows `issue-<n>` worktree names; the
`origin/feat/222-plan-update` branch was left (remote branch deletion needs approval).

---

**`main`'s `Needs owner`/`Closed` snapshot as of 2026-09-05, recovered during the 2026-09-10
`copier update` reconciliation.** `main`'s `STATE.md` had not been synced from the orchestration
home branch since around this point — see the Cursor section above, and `HISTORY.md`/`STATE.md`
on the home branch (`claude/workout-tracker-backlog-bu9qnw`) for what's actually live today. This
is preserved as historical record, not current status; several items below (the accounts
approvals, #105/#86/#87, the orphaned-child-issue template gap) were resolved in the days
following and are not open anymore.

- **One wording call, low stakes but it caused this tick's misread.** This file's Next action used to
  say the accounts approvals are "granted per-step as each predecessor lands", while `DECISIONS.md`'s
  standing approval says #105/#86/#87 are covered outright. The owner resolved it live in favour of
  `DECISIONS.md`, and the stale phrasing is now removed — noted here only so the contradiction is
  not re-introduced from an older cursor.
- **#30/#32 need a 5-minute spec skim, not a decision.**
  `docs/superpowers/specs/2026-08-31-ai-structured-io-design.md` (refreshed and current as of #114)
  gates itself on an owner skim before either Issue may be split into `ready` children. Every
  fork-in-the-road question in it was already answered by owner Q&A on 2026-08-30; the skim is
  confirming the spec-writer's mechanism design, not re-deciding anything. Until it happens, #30 and
  #32 stay `intake` and cannot become executable work — which matters more than usual right now,
  because with #105 unapproved the executable queue is empty.
- **#105 needs `/orchestrate approve 105`.** Genuinely unblocked (see Next action above) but not
  literally named by the standing approval on file, and GUARDRAILS' approval rule has no
  unattended-execution exception. This is the one thing between here and a working, testable login
  — once approved, the next tick can ship a screen the owner can actually use: receive the real
  invite email, set a password, log in, see the top bar change, log out.
- **Off-site backups: working now, likely to lapse again around 2026-09-11/12.** Re-authorized
  2026-09-04 21:24 (confirmed landing in Drive, `/api/health` reads `ok`), but the Google Cloud
  OAuth app is still in "Testing" publish status, which expires refresh tokens every 7 days. Fixing
  this for good was **deliberately deferred by the owner** (#94, closed `not_planned`) — full
  reactivation steps (which OAuth scopes to drop, exact console URL, why it was left alone) are
  written out in #94 for whenever it's picked up. Local snapshots (90-day retention on the Pi) are
  unaffected either way. Backup alerting (healthchecks.io) is separately deferred, same owner call
  (#89, closed).
- **`#86`'s issue body is stale** — still describes replacing all 7 `_default_profile_id` call
  sites, which #110 already did. Left a scope-narrowing comment on #86 rather than editing the
  owner's own issue text; flagging here so it isn't mistaken for drift nobody noticed.
- **`[template]` IMPROVEMENTS.md entry (2026-09-02), newly triaged this tick:** split-created child
  Issues can land with no state label at all (real case: #68 sat invisible to both the `ready` and
  `intake` tracks for 3 days). Belongs in `agent-scaffold` per GUARDRAILS "Cross-repo writes", which
  requires "a named, explicit credential set up for that purpose — never implied by this repo's own
  `gh` auth." This session has no such dedicated credential, only ordinary multi-repo access, so
  flagging rather than opening that PR myself. Improvements cursor advanced to 4 regardless
  (triaged, not silently dropped) — see `IMPROVEMENTS.md`.
- **`[unsure]` IMPROVEMENTS.md entry (2026-08-30):** the `code-review` skill's forked execution
  silently reviewed the wrong attached repo (kapekost-web instead of workout-tracker) when
  invoked with no explicit target during the #38 tick. Not fixable via a PR in this repo or the
  template repo — looks like Claude Code harness/skill-runtime behavior. Flagging per PLAYBOOK
  step 8 rather than guessing at a fix.
- **`[unsure]` IMPROVEMENTS.md entry (2026-08-31):** the Agent tool, dispatched without
  `isolation:'worktree'` for #66's execution, shared the parent session's own working
  directory/git checkout by default — its `git checkout -b ...` silently switched the
  orchestrator's own checked-out branch mid-session. Caught via a stale-file system-reminder, not
  a loud failure. Not fixable via a PR in this repo — Agent-tool/harness default behavior. Real
  fix candidate for `PLAYBOOK.md`'s Execute step: default to `isolation:'worktree'` for any
  subagent dispatch that does its own git branch/commit work.

### Closed 2026-09-04
- ~~**Orphaned branches, manual cleanup scheduled**~~ — **done**. 28 dead remote branches deleted.
  The runner's long-standing 403 on `git push --delete` turned out to be specific to the GitHub
  App's permission set: the same command runs fine from the owner's Mac with the owner's own
  credentials. Worth remembering as the workaround rather than re-filing this each tick.
- ~~**Branch auto-delete-on-merge is silently broken**~~ — **resolved**. Verified via
  `gh api repos/kapekost/workout-tracker --jq .delete_branch_on_merge` → `true`. The setting is
  on, so merged branches clean themselves up and the pile stops growing.
- ~~**`STATE.md` on `main` is stale and conflicts with this branch**~~ — **resolved this tick**.
  The conflict was real but turned out to be strictly additive: `main`'s side was empty in the
  conflicting region, so this branch already contained every entry `main` had plus the newer ones.
  Verified entry-by-entry that nothing on `main` was dropped before committing the resolution.
  `IMPROVEMENTS.md` conflicted the same way and was resolved by keeping all four entries in date
  order.

---

- **2026-09-05 later (both tracks owner-gated — spec refreshed, approval gap found):** Ready track
  stopped at step 3: #105 is the only `ready` Issue and carries no `approved` label, so GUARDRAILS
  forbade executing it and forbade fixing that here. Took the intake track instead (#30 claimed on
  the live branch before any work, per "Claiming work").

  **The real find: `main`'s orchestration docs are a trap, and they had just cost two ticks.** The
  tick's first conclusion — that no standing approval had ever been recorded, since
  `grep -i approv DECISIONS.md` came back empty — was wrong. The record exists, names #105/#86/#87
  explicitly, and quotes the owner ("let's trust the process on these approvals"). It lives on the
  **home branch**, which by owner decision (`DECISIONS.md` 2026-09-04) never merges to `main`; doc
  commits go there and only get cherry-picked onto `main` selectively. `main` was missing six
  DECISIONS entries and 28 commits' worth of `STATE.md`. PLAYBOOK step 1 said only "read `STATE.md`,
  `GUARDRAILS.md`, `DECISIONS.md`" without saying *from where*, so both this tick and PR #113 before
  it read the working tree — i.e. `main` — and reported the accounts chain blocked on an approval
  that had been granted hours earlier. It surfaced only because clearing the In-flight claim forced a
  merge that exposed the divergence; nothing in the loop would otherwise have caught it.

  Fixed rather than noted: PLAYBOOK step 1 now names the branch to read these files from and says
  why, and `main`'s `DECISIONS.md` was synced to the home branch's (its one unique entry, the thinner
  "#27 → P3", is fully subsumed by the home branch's "Prove the accounts UX before closing the gate",
  verified before overwriting). The owner confirmed the standing-approval reading live, and **#105
  went to execution in the same tick** — under the standing approval, with no `approved` label added
  by the runner.

  **Intake: #30 picked, stays `intake`, and the reason is narrow.** Its mechanism is fully specced
  (`2026-08-31-ai-structured-io-design.md`, shared with #32), but that spec's own Status block gates
  splitting on an owner skim — it was drafted from recorded Q&A rather than walked through live.
  Not a failed INVEST gate and not a guess to be made; PLAYBOOK's third intake outcome (waiting on a
  spec, not on an answer) covers it exactly.

  **What was actually shipped: #114**, refreshing that spec so the skim is against reality. Two of
  its statements had become traps rather than staleness: it named #67 as the login dependency (closed
  as superseded 2026-09-04) and instructed an executor to scope rows with `_default_profile_id`
  "until #67 supplies the real one" — which #110 has since replaced with a single
  `acting_profile_id(conn)` seam (`backend/main.py:63`) and which #86 deletes outright, so following
  the spec literally would have reintroduced the exact call site #86 exists to remove. Its four
  `backend/main.py` line references had also drifted ~650 lines. Design decisions untouched; CI green
  on the pushed head (`d7ff9c8`), squash-merged. A real find fell out of it: #110 delivered
  per-profile scoping independently of login, so #30/#32 depend only on #86, not the whole chain.

  **No IMPROVEMENTS.md entry this tick** — the one piece of friction found (the missing standing
  approval) is a gap in this repo's own docs, already tracked under "Needs owner", not feedback about
  the template or the harness.
- **2026-09-05 (state reconciliation — large untracked gap found, no execution):** Ran the normal
  tick algorithm; step 2's reconcile found this file badly stale and spent the tick correcting it
  rather than executing new work. Local checkout, `claude/orchestrate-xi7tyc`, and `origin/main`
  were all identical (`240acc4`) — the drift was entirely in this file's Cursor/Tick log, not in
  code or GitHub issue/comment state, which were internally consistent throughout.

  **What actually shipped since the last recorded cursor** (reconstructed from `git log` and issue
  state, since no tick wrote it down as it happened): **#84** (schema v6 + auth core — #101 plan,
  #102 playbook fix, #103 execution, #104 deploy note) and **#85** (Resend invite/reset, rate
  limiting, owner bootstrap — #107) both merged under the standing-approval mechanism (#106 added
  it to GUARDRAILS). The owner then personally opened **#110** — a real cross-profile data leak
  (reads never scoped to a profile, only writes were, since #66's deliberate deferral) — and it
  shipped same-day via #112. #86 was rescoped in place (comment posted this tick narrowing it now
  that #110 landed) and had its frontend screens split into new **#105**. Also merged in the same
  window: #88/#93/#94/#89 (backup heartbeat-to-file, weekly cron, off-site/local status split,
  OAuth publish deferred, alerting deferred — #91/#95-#100), #108 (deploy env vars → target `.env`),
  #109 (Resend User-Agent fix), #111 (CI secrets/env-file scan). Owner also deprioritized #27 to P3
  via an issue comment (2026-09-05) that was never logged to `DECISIONS.md` — added it this tick.

  **Corrected this tick:** `STATE.md` Cursor/Next-action/Needs-owner rewritten to match reality;
  `DECISIONS.md` gained the missing #27 entry; #105 relabeled `blocked` → `ready` (its only
  blocker, #85, is merged) — it is not, however, literally named by the existing standing-approval
  text (which says `#84-#87`), so it still needs its own `/orchestrate approve 105` rather than
  being treated as covered; a scope-narrowing comment posted on #86; the `[template]`
  IMPROVEMENTS.md entry from 2026-09-02 triaged (flagged to Needs-owner rather than actioned — no
  dedicated cross-repo credential available this session per GUARDRAILS), cursor advanced 3 → 4.

  **No code executed this tick** — with #105/#86/#87 all needing either a dependency or an owner
  approval, and the only other track (intake: #30/#32/#33, already spec'd) being backlog grooming
  rather than anything try-able, judged the highest-leverage use of this tick to be surfacing the
  #105 approval ask clearly rather than spending the same budget on a intake split. Flagged as a
  judgment call, not a rule — next tick can do the intake split if the owner would rather have that
  than wait on an approval click.
- **2026-09-04 (owner-driven session — accounts designed, backups found broken):** Not an
  unattended tick; the owner asked for a status pass and the next round of work.

  **Found broken, needs the owner:** off-site Google Drive backups have been failing since
  2026-09-02 (`invalid_grant`), last good copy 2026-08-31. Caught from `/api/health`'s
  `last_backup_status: "failed"` while checking what was actually deployed. Local snapshots are
  fine — `rclone copy` sits after the snapshot reaches the host's disk, so the chain kept
  producing them. Cause matches the "Testing publish status expires grants every 7 days" trap
  already written down in `AGENTS.local.md`; the client_id migration was exactly 7 days before the
  first failure. See "Needs owner".

  **Accounts designed.** #67 and #68 merged into one workstream and closed as superseded — the
  owner's 2026-09-02 emailed-link decision makes them mutually dependent, so neither can go first.
  Spec at `docs/superpowers/specs/2026-09-04-accounts-auth-design.md` (PR #83), split into #84-#87.
  Two choices were settled by measuring on the real Pi instead of assuming, both of which changed
  the answer: bcrypt cost 12 (627 ms) over any memory-hard KDF, because OWASP's scrypt baseline
  wants 128 MiB against ~185 MiB free and each concurrent memory-hard hash reserves its full
  working set — a few parallel logins to an unauthenticated endpoint could OOM the container on a
  box that also runs Home Assistant; and confirming both bcrypt and argon2-cffi ship aarch64
  wheels, so the Dockerfile's no-build-tools rule survives either way.

  **Two sequencing traps found while designing, both recorded in the issues rather than left to be
  rediscovered:** gating `/api/events` breaks the nightly backup heartbeat (it posts there from
  cron with no session and swallows failures via `|| true`), so #88 must land before or with #86;
  and taking the cron weekly makes `/api/health`'s 26h staleness check permanently `stale`, so the
  threshold has to move with the schedule — a signal that is always red is one nobody reads, which
  is how this week's failures went unnoticed for three nights.

  **Dependabot #80/#81 hand-verified and merged.** Both were green in CI, which proves little for
  #81: CI runs tests bare-metal and never builds the Dockerfile, the same blind spot that kept
  #7/#23 open for weeks. Verified by hand instead — full `docker buildx build --platform
  linux/arm64` (deps installed in 5.2s with no compilation, so the no-gcc premise still holds on
  py3.14), 88 backend tests on py3.14 + pydantic 2.13.5, container smoke test, fresh DB migrating
  to `user_version = 5`, image +4 MB. #81 left two things behind — CI still pinned to py3.11, and
  a Dockerfile comment still asserting the wheel fact for py3.11 — both fixed in #82, which also
  writes the "CI never builds this Dockerfile" warning into the comment so the next base-image
  bump doesn't trust a green check either.

  **Housekeeping:** 28 dead remote branches deleted, closing a "Needs owner" item that had been
  open since 2026-08-30. The runner's 403 on `git push --delete` is specific to the GitHub App's
  permissions — the same command works from the owner's Mac. `delete_branch_on_merge` also
  verified on, so the pile stops growing. `AGENTS.md`'s Status section refreshed: it claimed
  `5247896` was live and "nothing is unreleased", when `17bd4fc` is deployed and `main` is 4
  commits ahead including a base-image change.
- **2026-08-31 (deploy repair → #78):** `main` reached the Pi for the first time since
  2026-08-25. The running app was pinned at `5247896`, **53 commits behind**, because the deploy
  path was broken in two independent places — both shipped and closed without ever having been
  run against the real target.
  1. **`scripts/deploy.sh` could not start.** It parses `AGENTS.local.md` for a
     `## Scripted deploy configuration` section and hard-fails via `: "${DEPLOY_HOST:?...}"` if
     absent. That section existed only in `AGENTS.local.md.example`, never in the real file. So
     #34/#61 shipped a deploy script that had never once executed. Fixed locally (the real file
     is gitignored, and stays that way per GUARDRAILS "Deployment knowledge stays local"), with
     the parser's four failure modes documented inline next to the values: keep the keys at
     column 0 above the next `## `; `DEPLOY_APP_DIR` must be absolute because it lands inside
     single quotes in a remote `cd`; the SSH key path must be absolute because the value is
     word-split unquoted onto the `ssh` command line; and **never** `BatchMode=yes`, despite the
     `.example` suggesting it — the key is passphrase-protected and BatchMode blocks the macOS
     keychain, surfacing as a misleading `Permission denied (publickey)`.
  2. **`deploy.sh` skipped the target-side `git pull`** — fixed via PR #78. The Pi supplies its
     own `docker-compose.yml` from its own clone; that clone was also at `5247896`, so it still
     hardcoded `image: ...:latest` instead of `:${APP_COMMIT:-latest}`. `APP_COMMIT` was
     therefore ignored, the stale image would have been re-created, and the script's own
     `/api/health` assertion would then have failed with a version mismatch that reads like a
     build problem rather than a stale-checkout one. The manual runbook had always done this
     pull; the scripted path dropped it. `--ff-only` so a diverged target halts loudly instead of
     quietly merging on the Pi.

  **Deployed `17bd4fc`, verified independently of the script's own assertion:** `/api/health`
  reports `version=17bd4fc` with `last_backup_status=ok` (not stale), `/` returns 200, the
  container runs `kapekost/workout-tracker:17bd4fc` (not `:latest` — direct proof the pull fix
  worked), the Pi's clone advanced to `17bd4fc`, and `homeassistant` stayed `Up (healthy)`
  throughout, as did `tailscale`.

  **Migration v3→v5 landed clean.** Snapshot taken before touching anything (845 rows, schema
  v3) and diffed against a post-deploy export: `user_version = 5`, `integrity_check = ok`, no
  leftover `*_old` tables, identical row counts, and every pre-existing row byte-identical on all
  shared columns — the only change is the added `profile_id`, backfilled to the `kapekost` admin
  profile. Worth recording that the risk was lower than it looked: the v3→v4 rebuild
  (rename → create → copy → **drop**) only touches `exercise_notes` and `personal_bests`, and both
  were empty. The 845 rows that exist live in tables it does not rebuild.

  **Rollback was impossible when this tick started** and is now possible: the running image and
  its predecessor were both untagged dangling IDs, one prune away from gone. Tagged
  `:5247896` and `:adbf3f5` explicitly on the Pi after confirming each one's identity from its
  `APP_COMMIT` env stamp rather than trusting the ID in the notes. Recorded in `AGENTS.local.md`,
  along with the caveat that rolling back below `17bd4fc` needs a DB restore, not just a tag
  swap — a pre-v4 image sees `user_version = 5`, no-ops its own migration, and then fails every
  insert into the rebuilt tables because it never supplies the now-`NOT NULL` `profile_id`.

  **Not fixed, flagged deliberately:** under the image's Python 3.11 `sqlite3`, DDL runs in
  autocommit, so the v4 rebuild is not atomic end-to-end — a crash mid-rebuild leaves a
  half-migrated DB. It completed cleanly here and both affected tables were empty, so the
  exposure was nil this time; it will not be on the next schema-changing deploy onto a non-empty
  `exercise_notes`. Out of scope for this tick, not silently dropped.
- **2026-08-31 (#69 → #77):** Shipped. Picked up directly (effort:S, no separate plan needed per
  `PLAYBOOK.md`'s effort:M+ threshold) once #67 turned out to be blocked on owner approval. Scoped
  down from the issue's full text to just the TopBar-display piece — schema v5 (nullable
  `profiles.icon`, seeded 💪 for `kapekost` so the display isn't empty immediately), `GET
  /api/profile/me`, `TopBar.jsx` rendering it — deferring the emoji-picker-at-creation-time piece
  since profile creation doesn't exist until #67. `code-review` (explicit target again) found two
  more real bugs: the brand title and the new profile chip shared one flex row with no
  shrink/overflow handling, so a longer username than the seeded one (nothing bounds
  `profiles.username`'s length) wraps "🏋 Gym Tracker" onto two lines on narrow viewports —
  confirmed live in a real browser, fixed with `nowrap`/`flexShrink:0` on the title and ellipsis
  truncation on the username. Separately, the new migration-guard test
  (`test_icon_migration_does_not_override_an_already_set_icon`) could never actually fail: by the
  time it ran, `user_version` was already 5 from the fixture's own setup, so its second `init()`
  call never re-entered the `if v < 5` block the guard lives in at all — confirmed by removing the
  guard clause from `main.py` and watching the test stay green regardless. Fixed by resetting
  `user_version` to 4 first (matching this file's other migration-guard tests), then verified it
  now fails without the guard and passes with it restored, same rigor as #66's import-path catch.
  Backend 88/88, frontend 216/216, build green. **Process note, logged honestly rather than
  glossed over:** this tick's own In-flight claim was pushed late — after the PR was already open,
  not before starting work, contrary to `PLAYBOOK.md`'s own "Claiming work" section. No actual
  collision occurred (no concurrent tick was running), but this is exactly the discipline that
  section exists to enforce; noting it so it doesn't quietly become a habit. All 3 checks green,
  merged squash.
- **2026-08-31 (#66 → #76):** Shipped. Executed the merged plan
  (`docs/superpowers/plans/2026-08-31-profiles-schema-migration.md`) via a background subagent,
  dispatched with an explicit file list and told not to touch `docs/orchestration/*` — it followed
  the plan's actual migration code verbatim (verified by diffing the final `_migrate` block
  against the plan's literal SQL) across 7 commits, 83/83 tests passing, and reported 5 small,
  well-reasoned deviations up front rather than silently diverging: two of the plan's own new
  tests had a real setup bug (resetting `PRAGMA user_version` alone doesn't simulate "pre-v4 data"
  for the two *rebuilt* tables, since the test fixture's `init()` already migrates them first —
  fixed by actually recreating the old table shape); one task-sequencing gap the plan had already
  pre-empted for a different function but not this one (pulled the fix forward, same resolution);
  5 pre-existing hardcoded `user_version == 3` assertions across two other test files broke on the
  version bump and needed updating to 4 (expected migration hygiene, not a bug); and one
  documentation-location assumption in the plan didn't match reality (schema history actually
  lives in `docs/CHANGELOG.md`, not `AGENTS.md`), resolved by using the closest existing analog
  since the task's own file target was unambiguous. None of this touched the migration design
  itself.

  **`code-review`, run with an explicit target (path + diff range) per this session's own logged
  harness gotcha, caught a real, severe bug the 83 passing tests never exercised:** once
  `profiles` joined `TABLES`, `/api/import` restoring *any* pre-v4 backup would permanently wipe
  the seed profile with no `"profiles"` key in the old envelope to restore it from — every write
  endpoint's `_default_profile_id()` then crashes with no way to self-heal (schema's already at
  v4, so the reseed guard in `_migrate` never re-runs, not even across a restart). A second,
  related bug: a real pre-v4 backup containing actual `exercise_notes`/`personal_bests` data (both
  pre-existing, already-shipped features — a plausible, not edge-case, scenario) would reject the
  *entire* import with a 400, since those two rebuilt tables now require `profile_id NOT NULL` and
  legacy rows don't have one. Both were exactly the restore-drill scenario `AGENTS.md`'s deploy
  runbook — and this migration's own plan — exist to catch, and the plan's own Task 6 reasoning
  ("NULL is exempt from FK enforcement... a one-time, expected consequence") was correct for
  `sessions`/`sets`/`events` but didn't extend to the two rebuilt tables or to `profiles` itself.
  Fixed directly (not deferred) before opening the PR: skip touching `profiles` on import when the
  envelope has no opinion about it, and backfill `profile_id` from the live default profile for
  any row landing in a `NOT NULL` `profile_id` column that doesn't supply one — same backfill
  philosophy the migration itself already uses. Two new regression tests confirmed failing with
  the exact reported symptoms (400; a broken write afterward) when reverted against the pre-fix
  code, passing with it restored. One minor `code-review` finding (`_default_profile_id`
  re-queries every write instead of caching) consciously left as-is — explicitly temporary code
  slated for removal in #67, not worth hardening further. Full suite re-verified green (85/85)
  after the fix. Posted the plan's own scripted hand-off comment on #67 (seeded profile's
  `password_hash IS NULL` by design; replace `_default_profile_id()` call sites, don't add a
  second mechanism) — corrected one wording slip in it immediately after posting. #67 and #69
  (both depended only on #66) labeled `ready`. All 3 checks green, merged squash.
- **2026-08-31 (#27 spec → #75):** Shipped, docs-only, given the extra care DECISIONS.md asked
  for rather than folded in alongside the other three specs this session.
  `docs/superpowers/specs/2026-08-31-public-access-design.md`: resolves the owner's actual
  2026-08-30 direction (keep the Pi, Cloudflare Tunnel not a VPN, Home Assistant safety is a hard
  requirement, sequenced behind real login), then designs the part actually left open — a tunnel
  alone only solves reachability/TLS, not access control, so proposed a second edge-level auth
  layer (Cloudflare Access, email allow-list) in front of the app's own login rather than treating
  the tunnel as sufficient on its own. Scoped the tunnel to exactly one ingress rule (this app's
  Compose service, over the internal Docker network) with Home Assistant explicitly never added to
  it. Rather than just asserting the design is safe, wrote a concrete, checkable verification list
  (confirm Home Assistant is actually unreachable through the new public hostname, confirm the
  ingress config has no catch-all rule, confirm no new router port-forward appeared, etc.) for
  whoever executes this to actually run through before it goes live — matching DECISIONS.md's
  explicit ask for a real home-network review, not just an app-level one. No real hostnames/tunnel
  IDs/account details anywhere in the doc — those stay in `AGENTS.local.md` per the existing
  convention; `docker-compose.yml`'s own already-tracked port numbers were fine to reference
  directly. Two things flagged explicitly as this spec's proposals, not owner decisions: the
  Access auth-method choice (§4) and the verification checklist itself (§5) — both need an actual
  skim, more so than a typical spec, per the PR body. Stays `intake`. All four intake issues
  (#27/#30/#32/#33) now have written specs. All 3 checks green, merged squash.
- **2026-08-31 (#33 spec → #74):** Shipped, docs-only, written in parallel with #66's execution
  (separate `git worktree` checkout — see the Agent-tool `IMPROVEMENTS.md` entry above for why
  that was necessary this tick). `docs/superpowers/specs/2026-08-31-nutrition-guidance-design.md`:
  resolves the owner's actual 2026-08-30 answers (bodyweight + height, standalone, ISSN-sourced,
  not personalized dosing), then does the spec-writer job — data model (two nullable columns
  direct on `profiles`, no history table), endpoint contracts, and the actual guidance copy written
  out close to verbatim (protein range formula, timing guidance, the always-visible disclaimer) so
  a future plan doesn't have to re-derive it. One thing surfaced rather than silently assumed: the
  ISSN protein guidance itself only needs bodyweight (it's g/kg) — height was the owner's own
  addition beyond that minimum, so the spec proposes a concrete, honest use (a contextual BMI
  figure, explicitly labeled a reference number, not a health assessment) and flags it as this
  spec's proposal, not a recorded decision, so it's easy to correct. Also narrower in sequencing
  than #30/#32: depends on #66 only, not #67 — bodyweight/height are meaningful even before real
  login exists, unlike per-profile import/coaching. Stays `intake` — next action is splitting into
  `ready` per the spec's §8. All 3 checks green, merged squash.
- **2026-08-31 (#30/#32 spec → #73):** Shipped, docs-only. Combined design for both issues in one
  pass, per the third Feature Intake outcome PR #71 named and IMPROVEMENTS.md's friction log —
  #30 and #32 independently converged on the same "structured AI output, reviewed and confirmed,
  then written to real data" shape, so one spec covers both rather than duplicating the
  review-before-write design twice. `docs/superpowers/specs/2026-08-31-ai-structured-io-design.md`:
  resolves every fork-in-the-road question either issue posed to the owner (all already answered
  in `DECISIONS.md` 2026-08-30 — nothing guessed here), then does the actual spec-writer job of
  designing the shared mechanism and concrete schemas — a new additive `/api/import/sessions`
  endpoint (separate from the existing disaster-recovery `/api/import`, matching its own
  `confirm`/envelope convention rather than inventing a parallel one), upsert-by-id semantics,
  lb→kg conversion offloaded to the AI's prompt instructions instead of app code, a new
  `exercise_targets` table for #32's proposed updates, and the recovery-science §7 constraint
  enforced structurally (no field in the response schema shaped like a percentage/readiness score)
  rather than only requested in the prompt. Both issues stay `intake` — this is a spec, not a
  split; splitting into `ready` children per the spec's §7 is the next action on these two, not
  done in this tick. All 3 checks green, merged squash.
- **2026-08-31 (#66 plan → #72):** Shipped, docs-only. `#66` is `effort:M` with no linked plan, so
  per `PLAYBOOK.md` step 3 this tick wrote the plan and stopped rather than executing directly.
  `docs/superpowers/plans/2026-08-31-profiles-schema-migration.md`: read the live schema
  (`backend/main.py`) rather than assuming it, which surfaced two real correctness traps the issue
  itself didn't call out — `exercise_notes` and `personal_bests` each carry a uniqueness constraint
  (`PRIMARY KEY`, `UNIQUE`) that must *expand* to include `profile_id`, which SQLite can't do via a
  plain `ALTER ADD COLUMN` (needs a rename/create/copy/drop rebuild); and `/api/import`'s existing
  per-table delete-then-insert-immediately loop requires `profiles` to be **first** in `TABLES`
  with `ON DELETE CASCADE` on every new FK, or a restore violates the FK either on delete (children
  still reference the parent) or on insert (parent doesn't exist yet). Also resolved the issue's
  own open question ("confirm the exact table list against the live schema") — `personal_bests`
  gets `profile_id` too, alongside the four tables the issue named. Plan hands off one item to
  #67 via a comment (Task 7): the seeded profile's `password_hash` is left `NULL` by design, so
  #67's login flow must handle a profile with no password set yet, not assume every profile has
  one. #66 stays `ready` — now unblocked for real execution next tick, not just plan-then-stop.
  All 3 checks green, merged squash.
- **2026-08-31 (status + tick resume):** `/orchestrate status` reconciled cleanly against live
  GitHub — zero drift from this file, nothing to correct (no open PRs beyond what's logged here,
  #66 confirmed the sole `ready` issue, #67/#68/#69 correctly withheld from `ready`, no new owner
  comments on any `intake`/`needs-clarification` issue since 2026-08-30). Confirmed both
  owner-pending items are genuinely still pending rather than assumed: the 13-branch cleanup
  command hasn't been run (all still present, unchanged SHAs), and the auto-delete-on-merge repo
  setting is still off (direct evidence: #71's own head branch survived its merge) — see "Needs
  owner" above for the now-updated tally.
- **2026-08-30 (PLAYBOOK.md fix → #71):** Shipped. Logged the "shaped but needs a spec" Feature
  Intake gap (hit on #27/#30/#32/#33 this session) via `scripts/append_improvement.sh`, then acted
  on it immediately rather than leaving it for a future review pass — small, well-understood,
  docs-only. `PLAYBOOK.md` step 3 now names this as a third Feature Intake outcome alongside
  relabel-`ready` and split-into-children. All 3 checks green, merged squash. Improvements cursor
  advanced to 2.
- **2026-08-30 (#30/#32/#33 triage, #70 opened):** Further owner Q&A, same session as the #29
  split. #30 (Import): build full-session import (working interpretation of a slightly uncertain
  answer, flagged on the issue for correction), scoped per-profile; POC-simple idempotency (no
  dedup handling yet); add-only overwrite semantics except upsert-by-id when the imported record
  names a known ID. #32 (Adaptive coaching): v1 is manual export-a-prompt only (live API
  explicitly deferred); cadence is before/after only ("during" scoped out); "update" stays a
  simple layer above existing per-session nudging, not a `workoutPlan.js` restructure; AI output
  can propose real profile/plan updates but only after explicit user confirmation, never
  fabricated; sequenced behind the user system (#66/#67). #33 (Nutrition): collect both
  bodyweight *and* height (new scope beyond the original bodyweight-only ask); ships standalone,
  not folded into #32; also sequenced behind #66 since the new fields need real profiles. #30 and
  #32 independently converged on the same underlying shape — structured AI output, reviewed and
  confirmed, then written to real data — flagged on both issues as worth one spec pass
  considering together. A future "competition/comparison screens across users" idea came up in
  passing during #30's triage; captured as new intake issue #70 rather than lost, per this repo's
  Feature Intake convention. All four (#27/#30/#32/#33) stay `intake` — direction is real now,
  but each still needs an actual written spec before splitting into `ready` work. Logged in
  `DECISIONS.md`. No code changes — pure triage.
- **2026-08-30 (#23 → #65):** Shipped. Bumped the Dockerfile's builder stage `node:20-alpine` →
  `node:26-alpine` — same target Dependabot PR #7 proposed, actually investigated this time
  instead of rubber-stamped, per the issue's own instruction. Root cause per the issue: npm
  11.19.0 (bundled with `node:26-alpine`) resolving `frontend/package-lock.json`'s optional
  platform packages differently than npm 10.x, producing a false-green in CI (which never touches
  the Dockerfile). Investigated for real rather than assumed: this sandbox has no Docker daemon
  (same confirmed constraint as #21/#22), so downloaded a checksum-verified
  `node-v26.8.1-linux-x64` binary directly from nodejs.org and ran actual `npm ci` under its
  bundled npm 11.19.0 — against the current lockfile, against the exact pre-#59 lockfile that
  still contained the `@esbuild/aix-ppc64@0.21.5` entry named in the original error, and again
  with `--os=linux --cpu=x64 --libc=musl` forced to approximate Alpine. All three succeeded
  cleanly; `npm install --package-lock-only` under node 26 regenerated the lockfile byte-identical
  to what's committed. **Real finding: no lockfile regeneration was actually needed** — `esbuild`
  is no longer even resolved in the dependency tree since #59's vite 5→8 bump already regenerated
  the lockfile fresh, so PR #7's original failure likely doesn't reproduce outside the real
  Alpine/musl `buildx` environment. Noted in `AGENTS.md`'s Gotchas section. Verification: 212/212
  vitest, prod build + real backend/dist smoke test (200 on `/`, correct `/api/health`), 69/69
  backend pytest, lockfile reconfirmed installing cleanly under the sandbox's own node 22/npm 10
  too. Playwright e2e blocked in this sandbox by an unrelated egress-proxy 403 — flagged as
  session-to-session sandbox variance (not a permanent constraint like the Docker one; #21/#22 had
  it working same-day) — CI's own Playwright run on GitHub's runner was the real gate regardless.
  Literal `docker buildx build` verification remains impossible in-sandbox and is flagged for a
  spot-check at the next real deploy, same precedent as #21/#22. `code-review` skill run with an
  explicit target this time (per the #38-tick gotcha) — fixed one real finding (a duplicate
  12-line Dockerfile comment re-narrating the AGENTS.md entry, trimmed to a pointer), correctly
  did *not* act on an out-of-scope one (node 26 vs. 24 LTS choice — flagged as a possible separate
  issue, not this one's job). All CI green, merged squash. Dependabot PR #7 closed, pointing at
  #65.
- **2026-08-30 (#29 triage → #66/#67/#68/#69):** Resolved via live owner Q&A during an
  `/orchestrate status` + tick session. Profiles are real, isolated, data-owning accounts, not
  just a label — explicit prework for later Google/Apple OAuth (not built now, but the schema
  shouldn't preclude it). Existing data migrates to a seeded `kapekost` profile with `role:
  admin` (no admin-only behavior built yet, just the flag). Real login gate before Home, not a
  device-remembered switcher. v1 auth is username + hashed password with email-based reset —
  OAuth explicitly deferred. Emoji icons confirmed fine for now. Split into #66
  (schema/migration, `ready` now — foundational, nothing else depends on it), #67 (login, depends
  on #66, not yet `ready`), #68 (password reset via email, depends on #67, not yet `ready`), #69
  (switcher UI, depends on #66, not yet `ready`). #68's one open question (which email provider,
  since this repo has no existing email-sending capability) was resolved same-session: **Resend**
  (matches `kapekost-web`'s existing pattern), API key to live in `AGENTS.local.md` per this
  repo's "deployment knowledge stays local" convention. #30 and #32 (both still `intake`) had
  their "depends on Profiles (#29)" notes updated to point at #66 instead, since #29 is now
  closed. No native GitHub blocked-by relationship set on #67/#68/#69 (no graphql-capable tool
  available this session) — sequencing is a manual note in each issue body and above instead.
  Logged in `DECISIONS.md`. No code changes — pure triage.
- **2026-08-30 (#61 follow-up → #63):** Shipped. `scripts/deploy.sh`'s `/api/health` check ran
  exactly once immediately after `docker compose up -d --force-recreate`, which returns as soon
  as the container *starts*, not once uvicorn is actually accepting connections — a real race
  that could fail a perfectly good deploy. Caught by the recurring routine's now-archived session
  (see below), which had independently kept working #34 after being interrupted mid-collision and
  compared its own draft against the merged #61 script before stopping for good. Verified the gap
  against the actual merged code first rather than trusting the claim on faith — confirmed real.
  Fixed with a retry loop (~30s, 15×2s) inside the *same* SSH session rather than one connection
  per attempt. `code-review` caught two real issues in the first draft of the fix itself before
  it shipped: swallowed stderr on persistent (non-transient) failures, and per-attempt SSH
  reconnect overhead that would've made the "~30s" claim inaccurate — both fixed by moving the
  loop into the remote shell entirely. Retry logic verified standalone (extracted the exact
  remote snippet, ran it directly: fails-then-succeeds and always-fails cases both correct).
  Session `session_01GPKYsV68JuLWsrZCwLYyFa` archived after this — confirmed idle since the
  interrupt, never pushed its own fix (the branch it intended to push to was already merged and
  squashed by then anyway, so that plan was moot regardless), nothing salvageable left in it.
- **2026-08-30 (#34 → #61):** Shipped. `scripts/deploy.sh` wraps the existing
  build→transfer→restart→verify runbook into one command, reading `DEPLOY_HOST`/
  `DEPLOY_APP_DIR`/`DEPLOY_SSH_OPTS` from a new `AGENTS.local.md` section instead of hardcoding.
  Adapted from a solid, complete draft found on the abandoned `tmp/repair-38-stacked-9` branch
  (see the #38 tick's orphaned-branch finding below) rather than written from scratch — fixed
  one real bug in it: the remote `docker compose up` step wasn't setting `APP_COMMIT`, so it
  would've silently deployed `:latest` instead of the built commit. `code-review` skill (run
  with an explicit path/target this time) caught a second real bug before shipping: the first
  draft of `AGENTS.local.md.example`'s own documentation broke the script's config parser (its
  fenced example repeated the section heading, truncating the `sed` range before the actual
  variable lines). Both fixed and verified — including against the real shipped `.example` file,
  not just a synthetic test fixture — before merging. All 3 checks green, merged squash.

  **Near-miss, worth the full story:** while this was in progress, the recurring routine (set up
  earlier this session) fired for the first time on its normal schedule and independently picked
  #34 too, in its own separate session — checked out the same branch, was about to make redundant
  edits. Caught via `get_session` (prompted by the owner asking "won't they clash?") and
  interrupted before it pushed anything: no git damage, but real cost wasted on now-discarded
  duplicate work. **Resolved same tick:** owner decided against relying on remembering to toggle
  the routine — `PLAYBOOK.md` gained a real "Claiming work" mechanism instead (a tick pushes an
  In-flight claim to `claude/workout-tracker-backlog-bu9qnw` the instant it picks an Issue,
  *before* any execution; other ticks check that live branch first and back off on a fresh claim;
  git's own push-rejection on a non-fast-forward is what actually enforces it, not just
  cooperative reading). Logged as a standing decision in `DECISIONS.md`. The routine itself stays
  disabled for now — nothing stops the owner re-enabling it whenever unattended coverage is
  wanted again; that's now safe to do.
- **2026-08-30 (#22 → #59):** Shipped. Coordinated `vite` 5→8.2.2, `@vitejs/plugin-react` 4→6.1.1,
  `vitest` 1→4.1.11 bump; lockfile deleted and regenerated fresh rather than hand-merged. Branched
  before #58 landed, so PR #59 conflicted with `main` on the same two files (`package.json`,
  `package-lock.json`) — resolved cleanly (non-overlapping `dependencies`/`devDependencies` lines,
  git's 3-way merge needed no manual edits) and the *combined* react-19 + vite-8 + vitest-4 state
  was fully re-verified together (212/212 unit, 14/14 Playwright, prod build, real backend +
  built-`dist/` smoke test, 69/69 backend pytest sanity check) — no interaction issues found.
  Real finding, not just an unverifiable gap: vite 8 defaults to the Rolldown bundler, adding a
  *new* family of per-platform optional native bindings — same bug class as the Rollup/Alpine
  issue this repo already hit once (`efd88ca`). Noted in `AGENTS.md`'s Gotchas section for the
  next real `docker buildx build` to watch for. Owner explicitly decided to merge without a
  literal Docker build (blocked in-sandbox by org egress policy, confirmed 3×) since merging to
  `main` isn't a deploy here — the real Mac build machine remains the actual gate. Dependabot PRs
  #13/#16 closed, pointing at #59.
- **2026-08-30 (#21 → #58):** Shipped. Coordinated `react`+`react-dom` bump to 19.2.8 — zero source
  changes needed (already on `createRoot`, no legacy patterns), zero other packages needed
  bumping (`react-router-dom`/`@testing-library/react`/`recharts` peer ranges already covered
  19). 212/212 unit, 14/14 Playwright, prod build, real backend + built-`dist/` smoke test all
  green. Literal `docker buildx build` blocked by this sandbox's org egress policy (Docker Hub
  CDN denied) — Dockerfile itself untouched by this PR, so merged on the strength of the rest;
  flagged in the PR for a real build-machine verification at the next deploy regardless.
  Dependabot PR #14 closed, pointing at #58.
- **2026-08-30 (owner check-in):** Owner reviewed the flagged items live. Decisions: (1) codify
  the intake-vs-ready sequencing precedent — `DECISIONS.md` entry added, `PLAYBOOK.md` step 3
  reworded to match; (2) delete the 11 orphaned branches — attempted, blocked by a GitHub App
  permission gap (see Needs owner); (3) proceed with #21/#22 now — dispatched below; (4) #27's
  direction still being talked through with the owner, not yet decided.
- **2026-08-30 (#38 → #55):** Shipped. Backfilled `docs/CHANGELOG.md` (in its correct
  2026-08-17 chronological slot, marked as written retroactively) and an `AGENTS.md`
  Design-docs bullet for the already-shipped Personal Bests feature — 5 commits verified
  against actual repo history first (`3eb468e`, `8af065e`, `82f164b`, `c1ff0ab`, `fd83851`),
  not just copied from the Issue body. Docs-only; `code-review` skill run on the diff (clean,
  no findings — note: its first invocation silently reviewed a different repo entirely in
  this multi-repo session, had to re-run with an explicit path/branch target to get a
  trustworthy result). All 3 checks green, merged squash. Also surfaced the orphaned-branch
  and intake-sequencing items now under "Needs owner" above.
- **2026-08-30 (#24 → #53):** Shipped. Added `backend-tests.yml` with an explicit `Backend tests`
  job name (frontend-tests.yml's job displays as plain `test`, which is what let backend-only
  Dependabot bumps merge on an unrelated green check). Supersedes #44, which was the same fix
  opened against a stale feature branch instead of `main` and closed same-day unexplained — #53
  is a clean rebase of it onto current `main`. All 3 checks green (`test`, `sanity`, `Backend
  tests`), merged squash, verified 69/69 backend tests locally first.
- **2026-08-30 (state reconciliation):** `/orchestrate status` found this file stale against
  live GitHub state: #36 was already closed (2026-08-29) but still listed above as open; #38
  (ready, opened 2026-08-26) and #27 (intake, opened 2026-08-26) were never reflected in the
  cursor. Corrected above — no code changes, just catching this file up to reality.
- **2026-08-30 (catch-up pass):** Reviewed 6 open Dependabot PRs. Merged #41 (recharts) and
  #40 (@testing-library/jest-dom) — green, no known blockers. Left #14/#16/#13/#7 open:
  each is individually broken for reasons already correctly diagnosed in #21/#22/#23 (peer-dep
  conflicts needing coordinated bumps; #7 passes CI but fails the actual `docker buildx build`).
  No action taken on #21-24 themselves — real engineering work, not a merge-queue item.
- **2026-08-30 (#35):** Shipped. `docker-compose.yml` reads the run tag from `$APP_COMMIT`
  instead of hardcoding `:latest`; `AGENTS.md`/`AGENTS.local.md` runbooks updated to match.
  Not yet deployed to the Pi — lands on the next real deploy.
