/** Utilitaires HTTP partagés par les routes du Worker. */

export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

/** Origines autorisées à appeler l'API : le site lui-même et l'adresse de test workers.dev. */
export const isAllowedOrigin = (origin, host) => {
  if (!origin) return true;
  try {
    const { hostname } = new URL(origin);
    return hostname === host || hostname.endsWith("sesia-patisserie.com") || hostname.endsWith(".workers.dev");
  } catch {
    return false;
  }
};
