     ✓ also sweeps expired compilation from status without requiring storage readiness 947ms
     ✓ never frees or retries an expired writing phase 1015ms
     ✓ refuses unknown legacy storage rather than freeing a possible orphan 815ms
     ✓ keeps two physical writers occupied after deadlines, cancels queued writes and leaves the real DB pool available 3756ms
     ✓ bounds five stalled inventories outside transactions and keeps authentication responsive 1832ms
 ✓ tests/unit/server/sandbox-security.test.ts (39 tests) 3977ms
   ✓ astGuard – forbidden modules (13)
     ✓ rejects child_process via import, export-from, require, import-equals and constant import() 1593ms
   ✓ astGuard – parsing, positions and result shape (4)
     ✓ has no false positives on every repository blueprint template (TS/TSX/config files) 911ms
   ✓ executor integration (3)
     ✓ isolated executor never sends guarded code to the runner and masks remote diagnostics 681ms
 ✓ tests/unit/publish-dialog.test.tsx (29 tests) 12237ms
   ✓ publish dialog with exact server selection (29)
     ✓ recovers an older uncertain publication after source edits without saving a new selection, then requires fresh consent for the current sources 2831ms
     ✓ retains the original edited-source receipt through GET404 and exact-UUID POST until published 384ms
     ✓ retains the original edited-source receipt through GET404 and exact-UUID POST until network 333ms
     ✓ retains the original edited-source receipt through GET404 and exact-UUID POST until definitive-rejection 502ms
     ✓ ignores delayed old-source recovery after a further account change 417ms
     ✓ ignores delayed old-source recovery after a further project change 407ms
     ✓ ignores delayed old-source recovery after a further source change 588ms
     ✓ reconciles a definitive revision conflict and creates a fresh saved selection on the next explicit retry 590ms
     ✓ releases only the rejected input receipt for publish_project_not_found 486ms
     ✓ preserves the UUID after network instead of starting a replacement 327ms
     ✓ preserves the UUID after timeout instead of starting a replacement 300ms
     ✓ preserves the UUID after unknown-input instead of starting a replacement 307ms
     ✓ preserves the UUID after invalid-response instead of starting a replacement 484ms
     ✓ does not remove a replacement receipt when an older rejection arrives 386ms
     ✓ rejects a save response for another project before storing or posting a publication 328ms
     ✓ restarts an abandoned building job using the same durable selection 503ms
     ✓ recovers a lost POST response through the saved UUID without a second save or publish 354ms
stdout | tests/unit/template-flow.test.tsx > template review and composer flow > keeps historical React sources after persistence and reload; manual checkpoints copy sources
\[Forge\] 23:49:17.520 restore: projekt obnovený z IndexedDB snapshotov=3

 ✓ tests/unit/template-flow.test.tsx (8 tests) 6121ms
   ✓ template review and composer flow (6)
     ✓ stages without AI or overwriting the current project; reject is lossless 802ms
     ✓ does not apply a stale template review or start compilation 2032ms
     ✓ filters the gallery, customizes a template and opens real file review 2084ms
     ✓ prompt handoff actually fills the home composer without generating 579ms
     ✓ keeps historical React sources after persistence and reload; manual checkpoints copy sources 412ms
 ✓ tests/unit/server/github-exporter.test.ts (14 tests) 14980ms
   ✓ prepares a public file review, requires explicit confirmation, and caches completed retries 3690ms
   ✓ rejects key/name reuse for a different request and another owner’s snapshot 1016ms
   ✓ does not publish an edited or deleted project after review 743ms
   ✓ expires an unconfirmed review without contacting GitHub 885ms
   ✓ never retries a failed or uncertain remote write automatically 930ms
   ✓ rejects a connection change between review and publication 769ms
   ✓ restores the exact server review after service recreation without publishing 932ms
   ✓ cancels only an owned proposal, keeps its tombstone and permits a fresh name reservation 1058ms
   ✓ releases only expired proposals, never a claimed or uncertain write 1027ms
   ✓ refuses to restore a review under a different GitHub connection 761ms
   ✓ recovers an accepted PATCH with a lost response using only GETs and caches the verified result 1535ms
   ✓ survives a process/storage failure after publication and project edits before reconciliation 535ms
   ✓ never guesses success for legacy evidence or a different GitHub identity 475ms
   ✓ does not downgrade verified recovery when an older in-flight writer later reports failure 575ms
 ✓ tests/unit/server/csrf-split-deploy.test.ts (17 tests) 9308ms
   ✓ session cookies (split deploy) (1)
     ✓ lov_token is HttpOnly + Secure + SameSite=Lax and lov_csrf is SameSite=Lax; never SameSite=None 4169ms
   ✓ a cookie alone never authorizes a state change (2)
     ✓ mismatched double-submit token: 403 376ms
   ✓ cross-site requests are refused even with a matching token (8)
     ✓ untrusted Origin → 403 origin_not_allowed 504ms
     ✓ no Origin, Sec-Fetch-Site cross-site → 403 origin_not_allowed 394ms
   ✓ legitimate requests still work (5)
     ✓ trusted Origin + matching double-submit token → 200 425ms
     ✓ no Origin, trusted Referer + matching double-submit token → 200 339ms
     ✓ same-origin fetch metadata + matching double-submit token → 200 413ms
     ✓ non-browser client (no Origin/Referer/Sec-Fetch-Site) + matching double-submit token → 200 489ms
 ✓ tests/unit/durable-jobs-review.test.tsx (1 test) 2791ms
   ✓ durable jobs path with AGENT_JOBS_WORKER=1 and VITE_AGENT_JOBS_CLIENT=1 (1)
     ✓ applies the worker result as pendingReview (same review flow as SSE), nothing is applied before approval 2781ms
 ✓ tests/unit/intent-chat.test.tsx (6 tests) 7782ms
   ✓ read-only AI chat (6)
     ✓ submits the workspace composer in automatic mode rather than forcing generation 3286ms
     ✓ re-runs a question through the chosen AI route and never starts an Instant Draft template 547ms
     ✓ copies the actual answer and keeps clipboard failures visible 743ms
     ✓ retains a partial answer as incomplete after a network interruption 2839ms
 ✓ tests/unit/server/sandbox-executor.test.ts (5 tests) 2964ms
   ✓ sandbox executor boundary (5)
     ✓ sends only files and bearer auth; unavailable runner never invokes host builder 2303ms
     ✓ validates result schema and redacts remote diagnostics 484ms
 ✓ tests/unit/server/github-cloud.test.ts (8 tests) 6174ms
   ✓ Cloud GitHub connection service (8)
     ✓ completes S256 flow, encrypts credentials and returns only public metadata after recreation 2685ms
     ✓ rejects wrong owner/nonce before network and does not infer permission from request 437ms
     ✓ does not resurrect an old in-flight connection after restart 908ms
     ✓ does not resurrect an old in-flight connection after disconnect 646ms
     ✓ fails closed for ciphertext tampering and wrong configuration 481ms
     ✓ consumes failed exchanges and never exposes provider errors or retries a code 331ms
     ✓ rejects oversized provider responses and does not create a connection 417ms
 ✓ tests/unit/server/cloud-auth.test.ts (10 tests) 6800ms
   ✓ Lovable Cloud identity bridge (10)
     ✓ uses the linked internal account and database plan, without trusting email or metadata 1668ms
     ✓ opens only account-owned Cloud billing routes using the fresh linked database plan 705ms
     ✓ persists through the real Hono API as Alice, preserving owner isolation and CAS 1015ms
     ✓ rejects forged, wrong-issuer, wrong-audience, expired, anonymous and service-role tokens 845ms
     ✓ fails closed without Cloud wiring or with missing identity storage 631ms
     ✓ restricts Cloud routes and rejects unsafe trust configuration 313ms
     ✓ supports the existing Basic Auth transport without weakening JWT or cookie checks 552ms
     ✓ reports key-service outages as unavailable rather than logging out a valid identity 396ms
     ✓ prepares explicit operator links read-only and applies them idempotently 420ms
 ✓ tests/unit/job-client.test.ts (20 tests) 1840ms
   ✓ store + UI (4)
     ✓ shows the exact Slovak transport texts and cancels via POST …/cancel; 409 is neutral 878ms
stderr | tests/unit/code-editor.test.tsx > build errors as lint markers > draws a real CodeMirror lint range on the reported line
TypeError: textRange(...).getClientRects is not a function
    at TextTile.coordsIn (file:///home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/node_modules/@codemirror/view/dist/index.js:2143:51)
    at LineTile.coordsIn (file:///home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/node_modules/@codemirror/view/dist/index.js:2056:27)
    at DocView.coordsAt (file:///home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/node_modules/@codemirror/view/dist/index.js:3308:21)
    at EditorView.coordsAtPos (file:///home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/node_modules/@codemirror/view/dist/index.js:8611:29)
    at Function.forRange (file:///home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/node_modules/@codemirror/view/dist/index.js:9379:28)
    at Object.markers (file:///home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/node_modules/@codemirror/view/dist/index.js:9647:51)
    at LayerView.measure (file:///home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/node_modules/@codemirror/view/dist/index.js:9536:27)
    at file:///home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/node_modules/@codemirror/view/dist/index.js:8252:34
    at Array.map (<anonymous>)
    at EditorView.measure (file:///home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/node_modules/@codemirror/view/dist/index.js:8250:42)

 ✓ tests/unit/server/jobs-admission.test.ts (8 tests) 6869ms
   ✓ POST /api/agent/jobs admission (Bora P1-2, P2-2) (8)
     ✓ P1-2: returns 503 agent_jobs_disabled and stores nothing when no worker runs 3168ms
     ✓ P1-2: caps queued + running jobs per owner; the (N+1)-th POST is 429 and a replay of an existing key still works 754ms
     ✓ P2-2: unverifiable quota returns 503 quota_unavailable 490ms
     ✓ P2-2: AI not configured returns 503 ai_not_configured; AI disabled returns 503 ai_disabled 788ms
     ✓ P3: the same Idempotency-Key with a different body is 409; the same body (any key order) still replays 402ms
     ✓ Task C: 8 concurrent POST requests create at most 3 jobs and the rest get 429 too_many_active_jobs 690ms
 ✓ tests/unit/code-editor.test.tsx (12 tests) 6691ms
   ✓ build errors as lint markers (4)
     ✓ draws a real CodeMirror lint range on the reported line 2988ms
     ✓ passes markers for the active tab from the last build into the editor 785ms
   ✓ FuzzySearch dialog (2)
     ✓ is an accessible combobox: arrows move the active option and Enter opens it 590ms
   ✓ CodePane tabs and quick open (3)
     ✓ opens a file with Ctrl+P, keyboard selection and Enter, then restores focus on Escape 727ms
     ✓ keeps unsaved drafts across tab switches and when a dirty tab close is cancelled 864ms
 ✓ tests/unit/server/sandbox.test.ts (11 tests) 2575ms
   ✓ M3 compile-only builder (bez runtime izolácie) (11)
     ✓ vygenerovaný React projekt sa reálne zbundluje do spustiteľného HTML 1311ms
     ✓ multi-file imports sa resolvujú (main → App → Sidebar) 417ms
     ✓ ne schválená dependency (axios) → zamietnutá, schválené prejdú 513ms
 ✓ tests/unit/server/generation-route.test.ts (22 tests) 10710ms
   ✓ /api/agent/generate, flag OFF (default): previous behavior (Bora probe R1) (2)
     ✓ no modelId: AI_DEFAULT_MODEL gets the calls, no route field, router models untouched 560ms
   ✓ durable worker uses the same model choice (2)
     ✓ flag ON: a job without modelId runs on the routed model and stores route in run_started 4307ms
     ✓ flag OFF (default): a job without modelId runs on the configured default, no route field 1655ms
   ✓ Bora W3 P3-5 regressions (probes R2 and Q1) (3)
     ✓ worker (router false): explicit modelId runs exactly that model, unknown modelId fails invalid_model 1400ms
     ✓ worker (router true): explicit modelId runs exactly that model, unknown modelId fails invalid_model 865ms
     ✓ generate on the router path (flag ON, no modelId) with exhausted quota: 429 quota_exceeded and 0 AI calls 839ms
 ✓ tests/unit/server/plan-model-block.test.ts (7 tests) 10950ms
   ✓ premium model block for non-pro plans (6)
     ✓ generate: alice (free / expired pro) gets 403 plan_upgrade_required, 0 AI calls, 0 quota 4250ms
     ✓ generate: uma (free / expired pro) gets 403 plan_upgrade_required, 0 AI calls, 0 quota 1205ms
     ✓ generate: pro is unchanged 1320ms
     ✓ autofix: free gets 403 before quota and AI 1078ms
     ✓ worker: free job fails plan_upgrade_required with 0 AI calls; pro job succeeds 1652ms
     ✓ /api/ai-models: premium locked for free, unlocked for pro 590ms
   ✓ planLookup (1)
     ✓ a missing user row (unknown plan) counts as free 819ms
 ✓ tests/unit/server/agent-jobs.test.ts (6 tests) 9336ms
   ✓ PostgresAgentJobStore (pg-mem + migrations) (1)
     ✓ persists jobs with idempotency conflict and owner scoping 7074ms
   ✓ durable /api/agent/generate + jobs API over HTTP (3)
     ✓ persists the run as a succeeded job and replays an idempotent request without re-consuming quota 1461ms
     ✓ serves owner-scoped job reads and cancels a running job 368ms
 ✓ tests/unit/server/autofix.test.ts (17 tests) 8477ms
   ✓ AUTOFIX (Step 4) (17)
     ✓ build chyba → AI patch → rebuild úspešný v 1 pokuse 5739ms
     ✓ už fungujúci build → 0 pokusov, ok=true 652ms
     ✓ AI patch je minimálny — nemení súbory, ktoré opravovať netreba 598ms
     ✓ posiela celý zdroj aj za 4000 znakov a zachová Unicode/CRLF mimo chyby 386ms
     ✓ nové cesty zachovajú povolené znaky a celý návrh zamietne traversal aj nepovolené znaky 388ms
 ✓ tests/unit/server/github-sync.test.ts (15 tests) 5301ms
   ✓ GitHub sync engine (agent-3) (11)
     ✓ stops with remote_changed and changed paths without writing anything 388ms
   ✓ GitHub sync Cloud route and token expiry (4)
     ✓ detects an expired stored connection without a new table 2706ms
     ✓ route: expired token returns github_reauth_required; sync success never echoes the token 871ms
     ✓ route requires Cloud auth and does not run sync anonymously 667ms
     ✓ client helper maps a remote_changed JSON body without exposing tokens 338ms
 ✓ tests/unit/server/github-ownership.test.ts (6 tests) 4138ms
   ✓ GitHub connector account isolation (6)
     ✓ hides another account’s metadata and rejects its export and disconnect without GitHub I/O 1934ms
     ✓ never promotes an anonymous pilot connection into a signed-in account 412ms
     ✓ applies the public-only configuration ceiling even to a previously broader grant 592ms
     ✓ does not infer a repository grant from the requested scope: "" 549ms
     ✓ does not infer a repository grant from the requested scope: "read:user" 344ms
 ✓ tests/unit/server/github-pending.test.ts (4 tests) 3378ms
   ✓ durable GitHub OAuth pending state (4)
     ✓ persists only digests, survives helper recreation and permits one consume 2173ms
     ✓ does not consume a valid flow for a wrong account, nonce or state 522ms
     ✓ replaces only the same owner’s flow and rejects expiry 427ms
 ✓ tests/unit/server/router-plan-tier.test.ts (8 tests) 3905ms
   ✓ HTTP + worker: plan comes from the server-side user row (2)
     ✓ free user: architecture prompt is clamped, mistral-large gets 0 calls; pro user gets mistral-large 2602ms
     ✓ worker: free owner is clamped via planFor, a failing plan lookup is treated as free 1059ms
stdout | tests/unit/account-persistence.test.tsx > per-account local persistence > switches the actual AppShell to the verified account after session revalidation
\[Forge\] 23:50:44.906 restore: projekt obnovený z IndexedDB snapshotov=1

stderr | tests/unit/account-persistence.test.tsx > per-account local persistence > switches the actual AppShell to the verified account after session revalidation
Warning: An update to AppShell inside a test was not wrapped in act(...).

When testing, code that causes React state updates should be wrapped into act(...):

act(() => {
  /* fire events that update state */
});
/* assert on the output */

This ensures that you're testing the behavior the user would see in the browser. Learn more at https://reactjs.org/link/wrap-tests-with-act
    at AppShell (/home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/src/app/AppShell.tsx:22:50)

stdout | tests/unit/account-persistence.test.tsx > per-account local persistence > switches the actual AppShell to the verified account after session revalidation
\[Forge\] 23:50:45.028 restore: projekt obnovený z IndexedDB snapshotov=1

stderr | tests/unit/account-persistence.test.tsx > per-account local persistence > switches the actual AppShell to the verified account after session revalidation
Warning: An update to AppShell inside a test was not wrapped in act(...).

When testing, code that causes React state updates should be wrapped into act(...):

act(() => {
  /* fire events that update state */
});
/* assert on the output */

This ensures that you're testing the behavior the user would see in the browser. Learn more at https://reactjs.org/link/wrap-tests-with-act
    at AppShell (/home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/src/app/AppShell.tsx:22:50)

stdout | tests/unit/account-persistence.test.tsx > per-account local persistence > ignores an older authentication response that arrives after a newer session check
\[Forge\] 23:50:45.711 restore: projekt obnovený z IndexedDB snapshotov=1

 ✓ tests/unit/account-persistence.test.tsx (9 tests) 1626ms
   ✓ per-account local persistence (9)
     ✓ switches the actual AppShell to the verified account after session revalidation 1191ms
stderr | tests/unit/preview-refresh.test.tsx > refreshes the compiled application without erasing its document or granting same-origin access
Warning: An update to CodeSession inside a test was not wrapped in act(...).

When testing, code that causes React state updates should be wrapped into act(...):

act(() => {
  /* fire events that update state */
});
/* assert on the output */

This ensures that you're testing the behavior the user would see in the browser. Learn more at https://reactjs.org/link/wrap-tests-with-act
    at CodeSession (/home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/src/features/workspace/CodePane.tsx:76:3)
    at CodePane (/home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/src/features/workspace/CodePane.tsx:30:51)
    at div
    at div
    at div
    at section
    at main
    at Workspace (/home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/src/features/workspace/Workspace.tsx:200:48)

stderr | tests/unit/preview-refresh.test.tsx > refreshes the compiled application without erasing its document or granting same-origin access
Warning: An update to CodeSession inside a test was not wrapped in act(...).

When testing, code that causes React state updates should be wrapped into act(...):

act(() => {
  /* fire events that update state */
});
/* assert on the output */

This ensures that you're testing the behavior the user would see in the browser. Learn more at https://reactjs.org/link/wrap-tests-with-act
    at CodeSession (/home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/src/features/workspace/CodePane.tsx:76:3)
    at CodePane (/home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/src/features/workspace/CodePane.tsx:30:51)
    at div
    at div
    at div
    at section
    at main
    at Workspace (/home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/src/features/workspace/Workspace.tsx:200:48)

 ✓ tests/unit/preview-refresh.test.tsx (1 test) 1348ms
   ✓ refreshes the compiled application without erasing its document or granting same-origin access 1295ms
 ✓ tests/unit/code-pane.test.tsx (11 tests) 2942ms
   ✓ main code editor isolation and immutable save (11)
     ✓ keeps the simple editor read-only until private draft recovery finishes 862ms
     ✓ retains the current draft guard while inspecting historical source and on return 371ms
 ✓ tests/unit/server/worker-intent-prompt.test.ts (1 test) 2203ms
   ✓ AgentWorker intent prompt version (1)
     ✓ passes the policy-selected intentPromptVersion to runAgent (run_started + intent system prompt) 2159ms
 ✓ tests/unit/error-boundary.test.tsx (10 tests) 1833ms
   ✓ 🛡️ AI Self-Healing Error Boundary (Preview Iframe -> Crash Recovery & Repair) (10)
     ✓ 3. React Workspace integrácia a Crash Banner v Composeri (3)
       ✓ zobrazí #runtimeCrashBanner po prijatí správy VORKEI_RUNTIME_ERROR_DETECTED z iframe 1122ms
 ✓ tests/unit/server/generate-job-create.test.ts (4 tests) 2961ms
   ✓ TIC TAC P2: slot leak when jobStore.create fails (1)
     ✓ a throwing create returns 503 job_create_failed and releases the budget slot (concurrency and daily count) 2198ms
 ✓ tests/unit/share-link.test.tsx (9 tests) 1674ms
   ✓ 🔗 1-Click Instant Shareable Link (Verejný náhľad pre klientov) (9)
     ✓ 3. React UI — TopBar tlačidlo Zdieľať a ShareModal (2)
       ✓ TopBar obsahuje tlačidlo #shareInstantBtn, ktoré vyvolá generovanie odkazu 357ms
       ✓ ShareModal zobrazí verejnú URL, QR kód a tlačidlo na kopírovanie 1066ms
 ✓ tests/unit/server/hono-proxy.test.ts (21 tests) 2785ms
   ✓ server-only Lovable → Hono proxy (21)
     ✓ round-trips a signed Cloud identity through proxy → real Hono → DB with CAS and isolation 2216ms
 ✓ tests/unit/autofix-loop.test.ts (24 tests) 2325ms
   ✓ bezpečnostné nálezy AST guardu sa nikdy neposielajú AI (4)
     ✓ reálny HostExecutor: eval neopravuje AI 1034ms
   ✓ Bora W3 P3-5: autofix s reálnym HostExecutorom a AST guardom (probe A1) (1)
     ✓ AI patch, ktorý pridá eval, zastaví AST guard: blocked=security, žiadny ďalší pokus a návrh sa zahodí 369ms
 ✓ tests/unit/server/sandbox-dynamic-esm.test.ts (5 tests) 587ms
   ✓ Dynamic NPM Package Resolver via ESM Import Maps (5)
     ✓ resolves lucide-react and canvas-confetti dynamically without local npm install 314ms
 ✓ tests/unit/server/jobs-output-visibility.test.ts (3 tests) 3238ms
   ✓ paid job output is only visible after succeeded (Bora P2-1) (3)
     ✓ a job cancelled after its stage was persisted exposes no files and debits nothing 2119ms
     ✓ a succeeded job shows the stage and the result patch 1081ms
 ✓ tests/unit/patch-review.test.tsx (6 tests) 2739ms
   ✓ source-bound review and proposal diff (6)
     ✓ shows real before/after before approval without mutating source files 1052ms
     ✓ approves exactly once, preserves the old snapshot and exposes the applied historical diff 329ms
     ✓ blocks approval after an edit beyond the captured source and never shows a false diff 381ms
     ✓ moves mobile review to Diff and returns to approval without consuming the proposal 526ms
     ✓ can inspect saved history and return to the current proposal 344ms
stdout | tests/unit/storeM2.test.ts > Store M2 (AI + persistence) > restoreFromDb: projekt sa obnoví po "refreshi"
\[Forge\] 23:51:13.306 restore: projekt obnovený z IndexedDB snapshotov=1

 ✓ tests/unit/storeM2.test.ts (24 tests) 2632ms
   ✓ Store M2 (AI + persistence) (24)
     ✓ applyStagedFiles: create/modify/delete make immutable child versions 595ms
     ✓ persistNow + immutabilné snapshoty v DB: história sa nezmení pri novej verzii 768ms
 ✓ tests/unit/rollback-dialog.test.tsx (2 tests) 5387ms
   ✓ RollbackDialog live version token (2)
     ✓ sends the liveVersion from GET versions as expectedVersion 3495ms
     ✓ after a 409 publish_live_conflict it reloads the token, asks for a fresh confirmation and retries with the new token 1842ms
 ✓ tests/unit/server/jobs-poll-rate.test.ts (2 tests) 7249ms
   ✓ jobs polling vs rate limit (Bora P3) (2)
     ✓ a client polling for a full minute is never 429 with the default (10/min generic) config 7150ms
stderr | tests/unit/inspector.test.tsx > Visual Click-to-Edit Inspector (Workspace Preview Iframe -> Chat Composer) > 3. React Workspace integrácia a prepojenie s Chat Composerom > odoslanie formulára (submit) vyčistí výber inšpektora po zadaní inštrukcie
Warning: An update to CodePane inside a test was not wrapped in act(...).

When testing, code that causes React state updates should be wrapped into act(...):

act(() => {
  /* fire events that update state */
});
/* assert on the output */

This ensures that you're testing the behavior the user would see in the browser. Learn more at https://reactjs.org/link/wrap-tests-with-act
    at CodePane (/home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/src/features/workspace/CodePane.tsx:30:51)
    at div
    at div
    at div
    at section
    at main
    at Workspace (/home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/src/features/workspace/Workspace.tsx:200:48)
Warning: An update to Workspace inside a test was not wrapped in act(...).

When testing, code that causes React state updates should be wrapped into act(...):

act(() => {
  /* fire events that update state */
});
/* assert on the output */

This ensures that you're testing the behavior the user would see in the browser. Learn more at https://reactjs.org/link/wrap-tests-with-act
    at Workspace (/home/vorkei/Projekty/LOV-DEVIL-BUILDER-2026/LOV-DEVIL-BUILDER-2026-main/src/features/workspace/Workspace.tsx:200:48)

 ✓ tests/unit/inspector.test.tsx (9 tests) 5457ms
   ✓ Visual Click-to-Edit Inspector (Workspace Preview Iframe -> Chat Composer) (9)
     ✓ 3. React Workspace integrácia a prepojenie s Chat Composerom (2)
       ✓ odchytí VORKEI_INSPECT_ELEMENT z iframe, predvyplní prompt draft a zobrazí badge vybraného prvku 3842ms
       ✓ odoslanie formulára (submit) vyčistí výber inšpektora po zadaní inštrukcie 1390ms
stdout | tests/unit/project-diff.test.tsx > project file comparison > follows actual ancestry after restore, retaining it across IndexedDB reload
\[Forge\] 23:51:46.669 restore: projekt obnovený z IndexedDB snapshotov=3

 ✓ tests/unit/project-diff.test.tsx (8 tests) 4082ms
   ✓ project file comparison (8)
     ✓ follows actual ancestry after restore, retaining it across IndexedDB reload 696ms
     ✓ compares the viewed version and switches versions and files through real controls 2854ms
 ❯ tests/unit/server/hardening.test.ts (21 tests | 1 failed) 6225ms
   ❯ P0 local cost and security guards (21)
     ✓ allows the exact local UI origin http://localhost:5173 408ms
     ✓ allows the exact local UI origin http://127.0.0.1:5173 22ms
     ✓ rejects untrusted Origin http://localhost.attacker.invalid before any paid work 69ms
     ✓ rejects untrusted Origin http://127.0.0.1.attacker.invalid before any paid work 40ms
     ✓ rejects untrusted Origin http://localhost:5173@attacker.invalid before any paid work 83ms
     ✓ rejects untrusted Origin http://localhost:5174 before any paid work 36ms
     ✓ rejects untrusted Origin https://attacker.invalid before any paid work 32ms
     ✓ rejects untrusted Origin null before any paid work 21ms
     ✓ rejects untrusted Origin  before any paid work 82ms
     ✓ does not reflect an untrusted origin in preflight responses 39ms
     × retains origin-free health access for the loopback CLI pilot 170ms
     ✓ blocks over-concurrent and over-daily admissions, with idempotent release 16ms
     ✓ discards an unstarted admission once and never refunds a completed one 12ms
     ✓ does not discard a new UTC day count when an older admission is rejected later 49ms
     ✓ redacts known credential classes without echoing canary data 3ms
     ✓ public deployment refuses AI and sandbox operations without production auth 95ms
     ✓ AI kill switch blocks a request before provider invocation 58ms
     ✓ AI request containing a canary secret is blocked before inference 162ms
     ✓ autofix HTTP responses redact provider exception secrets 4457ms
     ✓ autofix rejects secret-bearing file paths before admission or provider use 24ms
     ✓ daily budget blocks the next AI request after one admitted run 268ms
 ✓ tests/unit/build-repair.test.tsx (11 tests) 4787ms
   ✓ explicit build repair with immutable review (6)
     ✓ sends selected models and complete files, reviews the verified diff, then approves once 3690ms
 ✓ tests/unit/server/sandbox-runner.test.ts (3 tests) 787ms
   ✓ private compile runner protocol (3)
     ✓ authenticates readiness and accepts only the narrow files schema 416ms
 ✓ tests/unit/server/agent.test.ts (19 tests) 895ms
   ✓ Hono app (Workstream A/D) (6)
     ✓ provider HTTP 500 → retriable error event 301ms
 ✓ tests/unit/ai-models.test.tsx (5 tests) 1343ms
   ✓ real server-backed model choice (5)
     ✓ shows only server models and binds backup consent to exact recipients 915ms
 ✓ tests/unit/server/github-production.test.ts (2 tests) 1060ms
   ✓ rejects persisted legacy sessions without an explicit owner, including in the pilot 979ms
 ✓ tests/unit/server/ai-admission.test.ts (10 tests) 1616ms
   ✓ AI quota admission and cancellation through HTTP (10)
     ✓ does not consume monthly or local budget for malformed, secret-bearing or unavailable requests 377ms
     ✓ returns denied quota admissions to local budget and leaves another account available 479ms
stdout | tests/unit/code-drafts.test.ts > scoped editor metadata > restores a draft after actual template persistence changes only the live file order
\[Forge\] 23:52:04.289 restore: projekt obnovený z IndexedDB snapshotov=1

 ✓ tests/unit/code-drafts.test.ts (9 tests) 482ms
   ✓ scoped editor metadata (9)
     ✓ restores a draft after actual template persistence changes only the live file order 327ms
 ✓ tests/unit/project-zip.test.ts (33 tests) 1451ms
   ✓ source-only ZIP integrity (33)
     ✓ uses UTF8 bytes for file/aggregate limits and refuses empty/over-count archives 1142ms
 ✓ tests/unit/ai-client.test.ts (17 tests) 280ms
stdout | tests/unit/code-apply.test.ts > main manual commit contract > reopens a persisted project in the workspace even when it has no conversation
\[Forge\] 23:52:09.326 restore: projekt obnovený z IndexedDB snapshotov=1

 ✓ tests/unit/code-apply.test.ts (10 tests) 354ms
 ✓ tests/unit/ai-usage-card.test.tsx (3 tests) 863ms
   ✓ honest token usage display (3)
     ✓ shows reported input/output tokens and incomplete coverage 589ms
 ✓ tests/unit/server/oauth-policy.test.ts (6 tests) 1039ms
   ✓ consumes OAuth state once through the actual router without a live provider 622ms
 ✓ tests/unit/ai-cost-widget.test.tsx (4 tests) 934ms
   ✓ AiCostWidget (4)
     ✓ shows last run and session totals in USD and EUR with accessible labels 563ms
 ✓ tests/unit/server/github-writer.test.ts (12 tests) 561ms
 ✓ tests/unit/server/mistral-agent.test.ts (7 tests) 607ms
 ✓ tests/unit/server/intent-policy.test.ts (3 tests) 714ms
   ✓ intent prompt rollout (3)
     ✓ changes prompt and rolls back on the same authenticated Hono app without extra calls 348ms
 ✓ tests/unit/login-recovery.test.tsx (1 test) 1083ms
   ✓ login recovery (1)
     ✓ restores the submit button after a network failure and permits retry 1063ms
 ✓ tests/unit/server/publish-public-isolation.test.ts (2 tests) 454ms
   ✓ keeps publication readiness and writes available when anonymous reads fill their bounded queue 425ms
 ✓ tests/unit/server/github-recovery.test.ts (19 tests) 786ms
   ✓ verifies the original public repository, exact branch commit/tree/parent and UTF-8 blob using GET only 378ms
 ✓ tests/unit/server/ai-usage.test.ts (16 tests) 564ms
 ✓ tests/unit/server/github-connect-routes.test.ts (10 tests) 508ms
 ✓ tests/unit/server/github-bff-sync.test.ts (8 tests) 556ms
   ✓ GitHub BFF: export/sync allow-list (wave 2 glue) (8)
     ✓ forwards a valid sync to POST /api/cloud-github/export/sync with bearer + bridge headers and returns the typed success 387ms
 ✓ tests/unit/persistence.test.ts (19 tests) 427ms
 ✓ tests/unit/server/intent-routing.test.ts (14 tests) 262ms
 ✓ tests/unit/server/provider-adapters.test.ts (21 tests) 431ms
 ✓ tests/unit/server/smart-router.test.ts (17 tests) 276ms
 ✓ tests/unit/server/provider-resilience.test.ts (18 tests) 344ms
 ✓ tests/unit/server/context-management.test.ts (14 tests) 600ms
 ✓ tests/unit/store.test.ts (6 tests) 280ms
 ✓ tests/unit/server/contextSecrets.test.ts (34 tests) 387ms
 ✓ tests/unit/conversation-render.test.tsx (1 test) 525ms
   ✓ renders local and restored transcript as text, including HTML-shaped user and assistant data 510ms
 ✓ tests/unit/server/github.test.ts (9 tests) 674ms
stdout | tests/unit/conversation-context.test.tsx > chat context and review outcome > persists a chat-only project and restores it only within its own account scope
\[Forge\] 23:52:40.390 restore: projekt obnovený z IndexedDB snapshotov=0

 ✓ tests/unit/conversation-context.test.ts (3 tests) 350ms
 ✓ tests/unit/server/mistral-catalog.test.ts (5 tests) 196ms
 ✓ tests/unit/editorManualHistory.test.ts (2 tests) 163ms
 ✓ tests/unit/server/patches.test.ts (17 tests) 224ms
 ✓ tests/unit/server/sandbox-wiring.test.ts (5 tests) 284ms
 ✓ tests/unit/server/cors-idempotency.test.ts (3 tests) 151ms
 ✓ tests/unit/server/ai-pricing.test.ts (21 tests) 194ms
 ✓ tests/unit/github-connect-client.test.ts (10 tests) 169ms
 ✓ tests/unit/github-export-visibility.test.ts (10 tests) 307ms
 ✓ tests/unit/theme.test.ts (93 tests) 241ms
 ✓ tests/integration/zipCleanBuild.test.ts (4 tests | 1 skipped) 303ms
 ✓ tests/unit/api-config.test.ts (7 tests) 75ms
 ✓ tests/unit/build-repair-client.test.ts (4 tests) 222ms
 ✓ tests/unit/server/secretRedaction.test.ts (41 tests) 110ms
 ✓ tests/unit/server/github-snapshot.test.ts (8 tests) 144ms
 ✓ tests/unit/project-zip-store.test.ts (6 tests) 162ms
 ✓ tests/unit/project-client.test.ts (3 tests) 113ms
 ✓ tests/unit/server/github-runtime.test.ts (21 tests) 83ms
 ✓ tests/unit/export.test.ts (47 tests) 108ms
 ✓ tests/unit/server/sandbox-docker.test.ts (7 tests) 134ms
 ✓ tests/unit/server/production-runtime.test.ts (9 tests) 111ms
 ✓ tests/unit/github-export-cloud.test.ts (7 tests) 152ms
 ✓ tests/unit/github-oauth.test.ts (16 tests) 64ms
 ✓ tests/unit/server/sandbox-queue.test.ts (4 tests) 101ms
 ✓ tests/unit/server/ai-cost-report.test.ts (12 tests) 107ms
 ✓ tests/unit/vfs.test.ts (10 tests) 58ms
 ✓ tests/unit/jsxValidator.test.ts (3 tests) 80ms
 ✓ tests/unit/server/project-storage-policy.test.ts (2 tests) 47ms
 ✓ tests/unit/zipCleanBuild.test.ts (11 tests) 54ms
 ✓ tests/unit/zip-readme.test.ts (1 test) 91ms
 ✓ tests/unit/server/secretRedaction-extra.test.ts (3 tests) 29ms
 ✓ tests/unit/server/publish-storage-gate.test.ts (1 test) 59ms
 ✓ tests/unit/server/ai-cost-dashboard.test.ts (1 test) 79ms
 ✓ tests/unit/utils.test.ts (3 tests) 74ms
 ✓ tests/unit/server/secretRedaction-bearer-case.test.ts (4 tests) 44ms
 ✓ tests/unit/e2eConfig.test.ts (1 test) 30ms
 ↓ tests/integration/billingPostgres.test.ts (73 tests | 73 skipped)
 ↓ tests/integration/cloudBridgePostgres.test.ts (26 tests | 26 skipped)
 ↓ tests/integration/projectsPostgres.test.ts (61 tests | 61 skipped)
 ↓ tests/integration/publishPostgres.test.ts (21 tests | 21 skipped)
 ↓ tests/integration/projectSyncPostgres.test.ts (10 tests | 10 skipped)
 ↓ tests/unit/server/liveSmoke.test.ts (1 test | 1 skipped)
 ↓ tests/integration/sandboxDocker.test.ts (33 tests | 33 skipped)

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ Failed Tests 11 ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯

 FAIL  tests/unit/project-sync.test.tsx > project UI → Hono → pg-mem → local cache > saves and moves a server project to trash while preserving its local copy
Error: expect(element).toBeEnabled()

Received element is not enabled:
  <button
  disabled=""
/>

Ignored nodes: comments, script, style
<html>
  <head />
  <body
    data-mode="work"
    data-view="chat"
  >
    <div>
      <dialog
        aria-labelledby="project-library-title"
        class="project-library"
        open=""
      >
        <div
          class="project-library-head"
        >
          <h2
            id="project-library-title"
          >
            Moje projekty
          </h2>
          <button
            aria-label="Zavrieť projekty"
            disabled=""
          >
            ×
          </button>
        </div>
        <p>
          Na server ukladáš ručne. Zmeny v editore sa priebežne ukladajú lokálne.
        </p>
        <div
          class="project-library-actions"
        >
          <button
            disabled=""
          >
            Obnoviť zoznam
          </button>
          <button
            disabled=""
          >
            Uložiť na server
          </button>
          <button
            disabled=""
          >
            Uložiť ako serverovú kópiu
          </button>
        </div>
        <p
          role="status"
        >
          Pracujem s projektmi…
        </p>
        <section
          aria-label="Spotreba AI tokenov"
          class="project-storage"
        >
          <p>
            <b>
              Tokeny tento mesiac
            </b>
          </p>
          <p
            role="status"
          >
            Načítavam spotrebu tokenov…
          </p>
          <button>
            Obnoviť spotrebu
          </button>
        </section>
        <h3>
          V tomto prehliadači
        </h3>
        <ul />
        <div
          class="project-library-head"
        >
          <h3>
            Na serveri
          </h3>
          <button
            aria-pressed="false"
            disabled=""
          >
            Kôš
          </button>
        </div>
        <p>
          Otvorenie zachová aktuálny uložený projekt. Ak nahrádzaš rovnaké lokálne ID, vytvorí sa jeho samostatná lokálna kópia so zdrojmi a históriou. Obnova z koša je možná do 30 dní.
        </p>
        <ul />
      </dialog>
    </div>
  </body>
</html>
 ❯ tests/helpers/projectSyncContract.tsx:120:83
    118|   it('saves and moves a server project to trash while preserving i…
    119|    render(<ProjectLibrary enabled onClose={()=>{}}/>);
    120|    await waitFor(()=>expect(screen.getByRole('button',{name:'Uloži…
       |                                                                                   ^
    121|    fireEvent.click(screen.getByRole('button',{name:'Uložiť na serv…
    122|    await screen.findByText('Zachytená verzia bola uložená na serve…
 ❯ runWithExpensiveErrorDiagnosticsDisabled node_modules/@testing-library/dom/dist/config.js:47:12
 ❯ checkCallback node_modules/@testing-library/dom/dist/wait-for.js:124:77
 ❯ node_modules/@testing-library/dom/dist/wait-for.js:97:7
 ❯ waitFor node_modules/@testing-library/dom/dist/wait-for.js:36:10
 ❯ node_modules/@testing-library/dom/dist/wait-for.js:164:54

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/11]⎯

 FAIL  tests/unit/server/billing-preflight.test.ts > billing preflight CLI > rejects a Portal probe unless the Stripe read was explicitly requested
Error: spawnSync /usr/bin/node-22 ETIMEDOUT
 ❯ run tests/unit/server/billing-preflight.test.ts:196:18
    194| const repo = resolve(import.meta.dirname, "../../.."), cli = join(…
    195| function run(args: string[], environment: Record<string, string> =…
    196|   const result = spawnSync(process.execPath, [cli, join(repo, "scr…
       |                  ^
    197|     cwd, encoding: "utf8", timeout: 15000,
    198|     env: { PATH: process.env.PATH, NODE_ENV: "test", MISTRAL_API_K…
 ❯ tests/unit/server/billing-preflight.test.ts:214:20

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/11]⎯

 FAIL  tests/unit/server/billing-preflight.test.ts > billing preflight CLI > stays default-off and never automatically loads the current directory dotenv
Error: spawnSync /usr/bin/node-22 ETIMEDOUT
 ❯ run tests/unit/server/billing-preflight.test.ts:196:18
    194| const repo = resolve(import.meta.dirname, "../../.."), cli = join(…
    195| function run(args: string[], environment: Record<string, string> =…
    196|   const result = spawnSync(process.execPath, [cli, join(repo, "scr…
       |                  ^
    197|     cwd, encoding: "utf8", timeout: 15000,
    198|     env: { PATH: process.env.PATH, NODE_ENV: "test", MISTRAL_API_K…
 ❯ tests/unit/server/billing-preflight.test.ts:223:22

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/11]⎯

 FAIL  tests/unit/server/billing-preflight.test.ts > billing preflight CLI > provides mode-aware configuration readiness without network by default
Error: spawnSync /usr/bin/node-22 ETIMEDOUT
 ❯ run tests/unit/server/billing-preflight.test.ts:196:18
    194| const repo = resolve(import.meta.dirname, "../../.."), cli = join(…
    195| function run(args: string[], environment: Record<string, string> =…
    196|   const result = spawnSync(process.execPath, [cli, join(repo, "scr…
       |                  ^
    197|     cwd, encoding: "utf8", timeout: 15000,
    198|     env: { PATH: process.env.PATH, NODE_ENV: "test", MISTRAL_API_K…
 ❯ tests/unit/server/billing-preflight.test.ts:230:20

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/11]⎯

 FAIL  tests/unit/server/billing.test.ts > billing HTTP → signed Stripe boundary → pg-mem > returns validated server-owned sandbox pricing without changing the account plan
Error: Hook timed out in 10000ms.
If this is a long-running hook, pass a timeout value as the last argument or configure it globally with "hookTimeout".
 ❯ tests/helpers/billingContract.ts:211:5
    209|     };
    210|     // Native cluster/schema/crypto cold start is fixture setup, s…
    211|     beforeEach(
       |     ^
    212|       async () => {
    213|         ({ db, close } = await connect());

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/11]⎯

 FAIL  tests/unit/server/github-preflight.test.ts > prints the disabled report and help without loading a cwd dotenv or calling a provider
Error: spawnSync /usr/bin/node-22 ETIMEDOUT
 ❯ run tests/unit/server/github-preflight.test.ts:13:18
     11| const cliScenarioTimeout = 35000;
     12| function run(args: string[], environment: Record<string,string> = …
     13|   const result = spawnSync(process.execPath, [cli, join(repo, entr…
       |                  ^
     14|     env: { PATH: process.env.PATH, NODE_ENV: 'test', MISTRAL_API_K…
     15|   if (result.error) throw result.error;
 ❯ tests/unit/server/github-preflight.test.ts:22:20

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/11]⎯

 FAIL  tests/unit/server/github-preflight.test.ts > never echoes malformed arguments or supplied secret values
Error: spawnSync /usr/bin/node-22 ETIMEDOUT
 ❯ run tests/unit/server/github-preflight.test.ts:13:18
     11| const cliScenarioTimeout = 35000;
     12| function run(args: string[], environment: Record<string,string> = …
     13|   const result = spawnSync(process.execPath, [cli, join(repo, entr…
       |                  ^
     14|     env: { PATH: process.env.PATH, NODE_ENV: 'test', MISTRAL_API_K…
     15|   if (result.error) throw result.error;
 ❯ tests/unit/server/github-preflight.test.ts:29:18

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[7/11]⎯

 FAIL  tests/unit/server/github-preflight.test.ts > reads only an explicitly selected dotenv file, with process env taking precedence
Error: spawnSync /usr/bin/node-22 ETIMEDOUT
 ❯ run tests/unit/server/github-preflight.test.ts:13:18
     11| const cliScenarioTimeout = 35000;
     12| function run(args: string[], environment: Record<string,string> = …
     13|   const result = spawnSync(process.execPath, [cli, join(repo, entr…
       |                  ^
     14|     env: { PATH: process.env.PATH, NODE_ENV: 'test', MISTRAL_API_K…
     15|   if (result.error) throw result.error;
 ❯ tests/unit/server/github-preflight.test.ts:40:12

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[8/11]⎯

 FAIL  tests/unit/server/github-preflight.test.ts > rejects bad runtime configuration before attempting DB connection or migrations
Error: spawnSync /usr/bin/node-22 ETIMEDOUT
 ❯ run tests/unit/server/github-preflight.test.ts:13:18
     11| const cliScenarioTimeout = 35000;
     12| function run(args: string[], environment: Record<string,string> = …
     13|   const result = spawnSync(process.execPath, [cli, join(repo, entr…
       |                  ^
     14|     env: { PATH: process.env.PATH, NODE_ENV: 'test', MISTRAL_API_K…
     15|   if (result.error) throw result.error;
 ❯ tests/unit/server/github-preflight.test.ts:49:20

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[9/11]⎯

 FAIL  tests/unit/server/hardening.test.ts > P0 local cost and security guards > retains origin-free health access for the loopback CLI pilot
AssertionError: expected { Object (ok, ai, ...) } to deeply equal { Object (ok, ai, ...) }

- Expected
+ Received

  {
    "ai": "not-configured",
    "auth": "disabled",
    "ok": true,
+   "stripe": "disabled",
+   "worker": "active",
  }

 ❯ tests/unit/server/hardening.test.ts:54:30
     52|     const res = await app.request('/api/health');
     53|     expect(res.status).toBe(200);
     54|     expect(await res.json()).toEqual({ ok: true, ai: 'not-configur…
       |                              ^
     55|   });
     56|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[10/11]⎯

 FAIL  tests/unit/server/intent-eval.test.ts > versioned 150-prompt intent evaluation > runs the real offline CLI from an unrelated cwd and refuses live flags and file overwrite
Error: Test timed out in 35000ms.
If this is a long-running test, pass a timeout value as the last argument or configure it globally with "testTimeout".
 ❯ tests/unit/server/intent-eval.test.ts:81:2


⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[11/11]⎯


 Test Files  6 failed | 123 passed | 7 skipped (136)
      Tests  11 failed | 1560 passed | 226 skipped (1797)
   Start at  00:44:03
   Duration  562.73s (tests 56%, import 20%, environment 13%, setup 6%, transform 5%, worker 1%)

    Isolate  136 workers spawned · ~2.92s startup each (spawn + environment, per file)
             at least ~129.35s faster with isolate: false — reuses workers across files instead of one per file

vorkei@VORKEI:~/Projekty/LOV-DEVIL-BUILDER-2026$ 