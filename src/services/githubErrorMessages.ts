/* Spoločný mapper serverových GitHub chybových kódov → slovenské správy pre UI.
 * Používa ho githubConnect (bridge/local connect + export bridge) a export/githubExport
 * (lokálny export). Neznáme kódy zostávajú bez zmeny (fallback volajúceho). */

export const GITHUB_DEFAULT_MESSAGE = 'GitHub prepojenie momentálne nie je dostupné. Skús to znova.';

export const GITHUB_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  cloud_identity_required: 'Prihlás sa znova a zopakuj prepojenie.',
  github_nonce_required: 'Prepojenie vypršalo alebo patrí inému účtu. Začni znova.',
  github_route_unavailable: 'GitHub konektor nie je na tomto serveri zapnutý.',
  github_connection_unavailable: 'GitHub bridge momentálne neodpovedá. Skús to znova.',
  github_connection_failed: 'GitHub bridge zlyhal. Skús to znova.',
  origin_not_allowed: 'Požiadavka mimo povoleného pôvodu.',
  json_required: 'Neplatný formát požiadavky.',
  github_not_connected: 'Najprv pripoj GitHub.',
  github_export_not_configured: 'GitHub export nie je nakonfigurovaný.',
  project_not_found: 'Projekt sa na serveri nenašiel. Ulož ho najprv.',
  snapshot_not_found: 'Vybraná verzia projektu sa nenašla.',
  invalid_sources: 'Vybraná verzia nemá bezpečné exportovateľné súbory.',
  public_confirmation_required: 'Export vyžaduje potvrdenie verejného repozitára.',
  export_request_conflict: 'Tento názov alebo pokus je už rezervovaný. Skús iný názov.',
  export_expired: 'Kontrola exportu vypršala. Začni nový export.',
  repository_exists: 'Repozitár s týmto názvom už existuje na tvojom GitHube.',
  github_write_failed: 'Zápis na GitHub zlyhal. Skús to znova.',
};

/** Vráti slovenskú správu pre známy kód; pre neznámy kód `fallback`. */
export function githubErrorMessage(code: string | undefined, fallback: string = GITHUB_DEFAULT_MESSAGE): string {
  if (!code) return fallback;
  return Object.prototype.hasOwnProperty.call(GITHUB_ERROR_MESSAGES, code) ? GITHUB_ERROR_MESSAGES[code] : fallback;
}
