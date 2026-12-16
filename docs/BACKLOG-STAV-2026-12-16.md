# LOV-DEVIL BUILDER 2026 — AKTUÁLNY STAV BACKLOGU

**Dátum aktualizácie:** 16. december 2026, ~02:00 CET
**Integračná základňa:** `main` @ `c84e54b` (squash #96)
**Lokálne brány (overené na `c1cdf77`, vetva #89):** lint 0 warningov · `tsc` exit 0 · build OK · testy 1922 prešlo / 0 zlyhalo (s `PROJECTS_PG_E2E=1`, PostgreSQL 127.0.0.1:5544)
**GitHub Actions:** NEBEŽIA. Príčina: účet je zamknutý kvôli fakturácii (`The job was not started because your account is locked due to a billing issue.`, annotácia check-runu `153059510340`, run `49689574422`, PR #89). Nie je to len vypnuté Actions v Settings.

---

## 1. ČO JE HOTOVÉ NA MAIN

### A. Produkčný runtime a nasadenie
- Fail-closed produkčný checklist `server/production.ts`; štart s `NODE_ENV=production` odmietne nekompletnú konfiguráciu.
- Šablóna `deploy/.env.example` a test driftu `tests/unit/deploy-config-drift.test.ts` (#88).
- Frontend hosting: Caddy (`deploy/Caddyfile`), SPA fallback a proxy `/api/*`.
- `vercel.json` odstránený (#96, `c84e54b`). README už neodkazuje na Vercel hosting.
- Produktové funkcie **Vercel export / deploy hook** (`deployHook.ts`, `OneClickExportModal.tsx`, `ExportDialog.tsx`, `githubProvisioner.ts`) **zostávajú**. Rozhodnutie: zachovať.

### B. Vlny 1–3 (durable jobs, GitHub, publish, autofix, billing)
- Durable agent jobs a worker, idempotencia, kvóta pri úspechu.
- Atomický slot lock `SELECT … FOR UPDATE` v `server/agent/jobs.ts`; testy `tests/unit/server/jobs-admission.test.ts`.
- Split-deploy CSRF: Origin allowlist a kontrola `Sec-Fetch-Site`/Referer; testy `tests/unit/server/csrf-split-deploy.test.ts`.
- GitHub: live OAuth cesta `githubSecure` / `githubConnect` / `githubCloud`, scope `public_repo`, affiliation `owner`.
- Publish engine, domény, rollback; Stripe webhook a rekonciliácia.
- Smart router za feature flagom; autofix max 3 pokusy s AST guardom.
- Import GitHub repo do editora (#91).

### C. PWA, SEO a diagnostika
- `public/manifest.webmanifest`, `favicon.svg`, `robots.txt`, `sw.js`, ikony, `.well-known/assetlinks.json` (placeholder fingerprintu, #88).
- Test `tests/unit/csrf-and-pwa.test.ts` overuje meta značky.
- `npm run diagnose` s vrstvou `imports` (#90, #92). Používa ju CI krok `diagnose --only config,hygiene,imports,deps --fast`.
- CI trigger: `push` + `pull_request` na `main` + `workflow_dispatch` (#94, `fef3b43`). Súbor je v poriadku, runy nebežia kvôli fakturácii.

### D. Zlúčené PR (15.–16. 12. 2026)

| PR | Obsah | Merge SHA |
|----|-------|-----------|
| #88 | lint, GitHub typy, PWA/TWA, regresné testy, deploy drift | `d0cd9bb` |
| #90 | diagnostika viacerých vrstiev | `0a43e14` |
| #91 | import GitHub repo do editora (konflikt vyriešený) | `2f51962` |
| #92 | diagnostika v CI, imports, oprava patchov | `6c36472` |
| #93 | odstránenie `deploy/archive/` | `02beeb2` |
| #94 | CI trigger push/PR | `fef3b43` |
| #96 | odstránenie nášho Vercel hostingu | `c84e54b` |

Zatvorené bez zlúčenia: #80 (nahradené #91), #95 (nahradené #96).

---

## 2. BLOKERY A OTVORENÉ BODY

### P0 — Fakturácia účtu blokuje CI
- Vlastník: **GitHub Settings → Billing** (účet, nie repo). Po vyriešení napíš agentovi „hotovo“; overí sa nový run na `c84e54b` a potom sa spustí `workflow_dispatch` na `main` až na druhé „áno“.
- Stuck run `49563142611` (`claude/lov-builder-unified`, `queued`, `jobs: []`): API ho nedá zrušiť (409 „has not been queued yet“). Zrušiť treba v UI: Actions → run → Cancel workflow.
- Po prvom zelenom/červenom runi sa môže ukázať, že CI (Playwright legacy a React E2E) sa líši od lokálnych brán. Bude to nový ticket, nie dôkaz, že #94 zlyhalo.

### P1 — PR #89 (draft)
- `fix(ui): ConnectionPanel apiUrl + distinct repo list errors`
- Stav: head `c1cdf77`, base `c84e54b`, ahead 2 / behind 0, `mergeable_state: unstable` (dôvod: check `test` čaká na billing, nie na kód).
- Pridanie `main` cez merge namiesto rebase, lebo rebase by vyžadoval force-push, ktorý pravidlá zakazujú.
- Ostáva draft. Zlúčiť až na pokyn „zlúč #89“.

### P1 — Vetvy (mazanie v GitHube UI; proxy DELETE blokuje)
Zlúčené alebo zatvorené, kandidáti na zmazanie:
`claude/ci-push-pr-trigger`, `claude/remove-vercel-main`, `claude/remove-deploy-archive`, `claude/github-pull-to-editor-resolved`, `claude/ci-diagnose-1797365525`, `claude/sleepy-mendel-dt2xvv` (#90), `claude/remove-vercel-json` (#95, zatvorený), `feat/github-pull-to-editor` (#80, zatvorený), `claude/lov-builder-unified` (#88; až po zrušení runu `49563142611`).

**Nemazať:** `main`, `claude/connection-panel-errors` (#89), všetky `codex/*`.

### P2 — Rozhodnutia

| Téma | Stav |
|------|------|
| Vercel export a deploy hook | zachovať |
| OAuth scope a affiliation | `public_repo` + `owner` v živej ceste; legacy `server/routes/github.ts` má `repo` a nie je mountovaný |
| Identifikátor modelu v histórii (`6c36472`, `dc07fd3`) | nahlásené; história sa neprepisuje |

### P2 — Čistenie kódu (odložené, kým CI nebeží)
- `server/routes/github.ts`: nie je mountovaný, ale používa ho test „consumes OAuth state once“ v `tests/unit/server/oauth-policy.test.ts` (dynamický import). Postup: prepísať test na `githubSecure`, až potom zmazať súbor.
- Spoločný error-mapper pre `githubConnect` a `githubExport`: iba návrh.

---

## 3. ČO SA ZMENILO OPROTI BACKLOGU Z 20. 11. 2026

| Bod z 20. 11. | Stav 16. 12. |
|---------------|--------------|
| `vercel.json` SPA hosting | odstránený (#96); hosting je Caddy |
| SEO a PWA: chýba `public/`, OG, manifest | hotové (#88) |
| Race na slotoch jobov (`FOR UPDATE`) | v kóde (`jobs.ts`) |
| CSRF split-deploy | v kóde a v testoch |
| Vlna 4 / merge vĺn 2 a 3 | zastarané: práca je na `main`; nový fokus je CI a #89 |

---

## 4. ĎALŠÍ KROK (PORADIE)

1. **Vlastník:** vyriešiť fakturáciu účtu (Settings → Billing), potom napísať „hotovo“.
2. **Agent:** overiť nový run na `c84e54b`; zrušiť `49563142611` (alebo ho zrušíš v UI).
3. **Agent:** #89 je hotový na vetve, čaká na CI a na tvoje „zlúč #89“.
4. **Vlastník:** zmazať leftover vetvy v GitHube UI.
5. Až potom: draft PR pre cleanup `github.ts` a error-mapper, ak to schváliš.

---

## 5. HISTÓRIA
Snímka z 20. 11. 2026 (`docs/BACKLOG-STAV-2026-11-20.md`, vetva `feat/issue-75-production-vercel`) už nie je platný plán. Tento dokument ju nahrádza. Starý súbor zostáva v gite ako archív.
