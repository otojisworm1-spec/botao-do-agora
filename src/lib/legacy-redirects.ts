/**
 * Endereços antigos do app (da época da Lovable) que continuam funcionando.
 * Links já enviados por e-mail, favoritos e o subdomínio app. levam para os
 * endereços novos com redirecionamento permanente (301).
 */

export const LEGACY_PATHS: Record<string, string> = {
  "/auth/login": "/login",
  "/auth/signup": "/signup",
  "/auth/forgot-password": "/esqueceu-a-senha",
  "/auth/confirme-seu-email": "/confirme-seu-email",
  "/reset-password": "/redefinir-senha",
};

/** Subdomínio antigo do app; tudo nele vai para o domínio principal. */
const LEGACY_APP_HOST_PREFIX = "app.";
/** O www leva para o domínio sem www, mantendo o caminho (um endereço só). */
const WWW_HOST_PREFIX = "www.";

function stripTrailingSlash(path: string): string {
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

/**
 * Devolve o endereço novo quando a requisição usa um endereço antigo,
 * ou null quando nada muda. A query string é mantida (tokens de login
 * vão nela ou no fragmento #, que o navegador mantém sozinho).
 */
export function legacyRedirect(url: URL): string | null {
  const path = stripTrailingSlash(url.pathname);
  const mappedPath = LEGACY_PATHS[path];
  const isLegacyHost = url.hostname.startsWith(LEGACY_APP_HOST_PREFIX);
  const isWwwHost = url.hostname.startsWith(WWW_HOST_PREFIX);

  if (!mappedPath && !isLegacyHost && !isWwwHost) return null;

  const target = new URL(url.toString());
  if (isLegacyHost || isWwwHost) {
    const prefix = isLegacyHost ? LEGACY_APP_HOST_PREFIX : WWW_HOST_PREFIX;
    target.hostname = url.hostname.slice(prefix.length);
    target.protocol = "https:";
    target.port = "";
  }
  if (mappedPath) target.pathname = mappedPath;
  else if (isLegacyHost && path === "/") target.pathname = "/login";

  return target.toString();
}
