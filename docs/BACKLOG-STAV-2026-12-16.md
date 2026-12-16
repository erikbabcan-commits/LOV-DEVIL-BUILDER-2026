# LOV-DEVIL BUILDER 2026 — AKTUÁLNY STAV BACKLOGU

**Dátum aktualizácie:** 16. december 2026, ~02:00 CET
**Integračná základňa:** `main` @ `c84e54b` (squash #96)
**Zdroj pravdy (brány):** lokálne — lint 0 warningov · `tsc` exit 0 · build OK · `npm test` 1921 prešlo / 0 zlyhalo / 35 preskočených (s `PROJECTS_PG_E2E=1`, PostgreSQL 127.0.0.1:5544). Overené na `c1cdf77` (vetva #89).
**GitHub CI:** NEPOUŽÍVA SA. GitHub Actions sú mimo plánu (účet nemá predplatné). Checky na GitHube (červené alebo `unstable`) nie sú brána ani blocker. Merge rozhodujú lokálne zelené brány a výslovný pokyn vlastníka („zlúč #…“).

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
- `npm run diagnose` s vrstvou `imports` (#90, #92). Lokálne spúšťanie: `npm run diagnose`.
- Workflow súbor `.github/workflows/ci.yml` (trigger z #94, `fef3b43`) zostáva v repo, ale GitHub Actions sa nepoužívajú. Nie je to otvorený bod.

### D. Zlúčené PR (15.–16. 12. 2026)

| PR | Obsah | Merge SHA |
|----|-------|-----------|
| #88 | lint, GitHub typy, PWA/TWA, regresné testy, deploy drift | `d0cd9bb` |
| #90 | diagnostika viacerých vrstiev | `0a43e14` |
| #91 | import GitHub repo do editora (konflikt vyriešený) | `2f51962` |
| #92 | diagnostika, imports, oprava patchov | `6c36472` |
| #93 | odstránenie `deploy/archive/` | `02beeb2` |
| #94 | workflow trigger push/PR (bez ďalšieho významu, CI nebeží) | `fef3b43` |
| #96 | odstránenie nášho Vercel hostingu | `c84e54b` |

Zatvorené bez zlúčenia: #80 (nahradené #91), #95 (nahradené #96).

---

## 2. OTVORENÉ BODY

### P0 — Lokálne brány ako jediný zdroj pravdy
- Každý merge a push musí mať lokálne zelené: `npm run lint` (0 warningov), `npx tsc --noEmit`, `npm run build`, `PROJECTS_PG_E2E=1 PROJECTS_TEST_DATABASE_URL=postgres://postgres@127.0.0.1:5544/lov_test npm test` (1921 prešlo / 0 zlyhalo / 35 preskočených).
- Ak sa niečo ukáže len na GitHube, neblokuje to merge. Nerieši sa billingom ani Actions nastaveniami.

### P1 — PR #97 (draft, docs)
- `docs: backlog status 16 Dec 2026` — len tento dokument a archívny odkaz v `docs/BACKLOG-STAV-2026-11-20.md`.
- Stav: draft, nezlúčené. Zlúčiť až na pokyn „zlúč #97“. Checky na GitHube sa ignorujú (mimo plánu).

### P1 — PR #89 (draft, UI)
- `fix(ui): ConnectionPanel apiUrl + distinct repo list errors`
- Stav: head `c1cdf77`, base `c84e54b`, ahead 2 / behind 0. Lokálne brány zelené.
- Pridanie `main` cez merge namiesto rebase, lebo rebase by vyžadoval force-push, ktorý pravidlá zakazujú.
- Ostáva draft. Zlúčiť až na pokyn „zlúč #89“.

### P1 — Vetvy (mazanie v GitHube UI; proxy DELETE blokuje, UI úklid bez väzby na CI)
Zlúčené alebo zatvorené, kandidáti na zmazanie:
`claude/ci-push-pr-trigger`, `claude/remove-vercel-main`, `claude/remove-deploy-archive`, `claude/github-pull-to-editor-resolved`, `claude/ci-diagnose-1797365525`, `claude/sleepy-mendel-dt2xvv` (#90), `claude/remove-vercel-json` (#95, zatvorený), `feat/github-pull-to-editor` (#80, zatvorený), `claude/lov-builder-unified` (#88).

Stuck run `49563142611` (`claude/lov-builder-unified`, `queued`, bez jobov): voliteľný úklid v UI (Actions → run → Cancel workflow). Nesúvisí s lokálnymi bránami ani s merge.

**Nemazať:** `main`, `claude/connection-panel-errors` (#89), `claude/backlog-2026-12-16` (#97), všetky `codex/*`.

### P2 — Rozhodnutia

| Téma | Stav |
|------|------|
| Vercel export a deploy hook | zachovať |
| OAuth scope a affiliation | `public_repo` + `owner` v živej ceste; legacy `server/routes/github.ts` má `repo` a nie je mountovaný |
| Identifikátor modelu v histórii (`6c36472`, `dc07fd3`) | nahlásené; história sa neprepisuje |

### P2 — Čistenie kódu (len na pokyn)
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
| Vlna 4 / merge vĺn 2 a 3 | zastarané: práca je na `main`; nový fokus je #89 a čistenie |
| CI na GitHub Actions | mimo plánu; brány sú lokálne |

---

## 4. ĎALŠÍ KROK (LEN NA POKYN VLASTNÍKA)

1. „zlúč #97“ — merge docs PR (po lokálnom greene).
2. „zlúč #89“ — merge UI PR (po lokálnom greene).
3. „áno“ — draft PR pre cleanup `github.ts` a error-mapper.
4. Vlastník: zmazať leftover vetvy v GitHube UI (zoznam vyššie).

Agent nič nemerguje ani nepushuje bez týchto pokynov.

---

## 5. HISTÓRIA
Snímka z 20. 11. 2026 (`docs/BACKLOG-STAV-2026-11-20.md`, vetva `feat/issue-75-production-vercel`) už nie je platný plán. Tento dokument ju nahrádza. Starý súbor zostáva v gite ako archív.
