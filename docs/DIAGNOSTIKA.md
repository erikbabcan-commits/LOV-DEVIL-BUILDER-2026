# Diagnostika projektu (`npm run diagnose`)

Jednotná, viacvrstvová diagnostika, ktorá jedným spustením zachytí drvivú
väčšinu staticky zistiteľných chýb a nezrovnalostí v repozitári. Orchestruje
už existujúce nástroje (TypeScript, ESLint, Vitest, Vite) a dopĺňa ich o
vlastné statické kontroly. Nič neinštaluje, nič nemení, nespúšťa vstupný kód
projektov.

## Spustenie

```bash
npm run diagnose              # plná diagnostika (bez ťažkého e2e)
npm run diagnose:fast         # rýchla — vynechá produkčný build a npm audit
npm run diagnose -- --no-tests
npm run diagnose -- --only types,lint,hygiene,imports
npm run diagnose -- --skip tests,build
npm run diagnose -- --strict  # aj WARN znamená neúspech (exit 1)
npm run diagnose -- --json    # strojovo čitateľný výstup (CI, nástroje)
```

## Vrstvy kontrol

| Kategória | Čo kontroluje | Kritická |
|-----------|---------------|----------|
| `config`  | Validita všetkých JSON/JSONC súborov; že skripty v `package.json` odkazujú na existujúce súbory; existencia `tsconfig` `include` ciest | áno |
| `hygiene` | Git merge-conflict markery, zabudnutý `debugger`, fokusované testy `.only` (tie potichu preskočia zvyšok), preskočené testy, `@ts-nocheck`/`@ts-ignore`, zapísané tajomstvá (kľúče/tokeny) mimo testov, verzované `.env`, počet TODO/FIXME | áno |
| `imports` | Importované, no v `package.json` nedeklarované balíky (rozbijú čistú inštaláciu, `tsc` ich cez tranzitívne závislosti nemusí odhaliť) = chyba; deklarovaná `dependency`, ktorá sa nikde neimportuje = varovanie. Builtiny, relatívne/subpath cesty, vnorené pod-projekty (`deploy/`, `tools/ci`) a fixture reťazce v testoch sa ignorujú | áno |
| `types`   | `tsc --noEmit` nad `src`, `server`, `tests/unit` | áno |
| `lint`    | `eslint src server tests` (chyby = fail, varovania = warn) | áno |
| `deps`    | `npm ls` (chýbajúce/nevalidné balíky v strome) a `npm audit` (zraniteľnosti) | nie |
| `tests`   | `vitest run` (unit + integračné) | áno |
| `build`   | `vite build` (produkčný build + bundler varovania) | áno |

## Výsledok a návratový kód

- `PASS` — bez nálezov
- `WARN` — nekritické nálezy (bez `--strict` nespôsobia neúspech)
- `FAIL` — chyby
- `SKIP` — vrstva vynechaná prepínačom

Návratový kód je `1`, ak zlyhá ktorákoľvek **kritická** vrstva (alebo pri
`--strict` aj pri varovaniach), inak `0`. Vhodné priamo do CI.

## Hranice (poctivo)

Žiadna statická diagnostika nezachytí doslova 100 % chýb. Táto pokrýva
staticky overiteľné vrstvy (typy, lint, konfiguráciu, hygienu, závislosti)
a behové unit/integračné testy. **Behové a produktové regresie** overujú
end-to-end a chaos sady, ktoré sú samostatné kvôli času/zdrojom:

```bash
npm run test:e2e
npm run test:e2e:chaos
```

Pre úplný obraz: `npm run diagnose && npm run test:e2e`.
