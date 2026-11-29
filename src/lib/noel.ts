import data from "@/content/noel.json";

/**
 * Données des coffrets de Noël (src/content/noel.json), typées pour le site.
 * Le Worker lit le même fichier : prix et créneaux ne peuvent pas diverger.
 */
export const noel = {
  ...data,
  opensAt: data.opensAt as string | null,
  closesAt: data.closesAt as string | null,
  promoUntil: data.promoUntil as string | null,
};

export type NoelProduct = (typeof noel.products)[number];
export type NoelPickup = (typeof noel.pickups)[number];

export const euro = (cents: number) => (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

/** Fin des commandes : `closesAt`, ou à défaut la fin de la promotion. */
export const endsAt: string | null = noel.closesAt ?? noel.promoUntil;

/** Une ouverture ou une fermeture à heure fixe est configurée : l'affichage dépend de l'heure. */
export const isGated = noel.opensAt !== null || endsAt !== null;

/** La promotion (bandeau, encart d'accueil, menu) est terminée à l'instant `now` (ms). */
export const promoEnded = (now: number) => noel.promoUntil !== null && now >= Date.parse(noel.promoUntil);

/** Texte du bandeau selon que les commandes ouvrent bientôt ou sont ouvertes. */
export function promoBarText(now: number): string {
  if (noel.opensAt && now < Date.parse(noel.opensAt)) {
    const when = new Date(noel.opensAt).toLocaleString("fr-FR", {
      timeZone: "Europe/Paris",
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
    });
    return noel.promo.barSoon.replace("{when}", `le ${when.replace(":", "h")}`);
  }
  return noel.promo.barOpen;
}
