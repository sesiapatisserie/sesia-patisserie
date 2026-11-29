"use client";

import { useEffect, useRef, useState } from "react";
import { contact } from "@/content/site";
import { endsAt, euro, isGated, noel } from "@/lib/noel";
import { cn } from "@/lib/utils";

const fieldClass =
  "w-full rounded-xl border border-ink/15 bg-cream-50 px-4 py-3.5 text-[0.95rem] text-ink transition-colors placeholder:text-ink-400 focus:border-gold focus:bg-white focus:outline-none";
const labelClass = "block text-[0.68rem] font-medium uppercase tracking-[0.18em] text-ink-500";

type Status = "idle" | "sending" | "redirecting" | "error";

const LOW_STOCK = 5;

const pad = (value: number) => String(value).padStart(2, "0");

function Countdown({ remaining }: { remaining: number }) {
  const total = Math.max(0, Math.ceil(remaining / 1000));
  const parts = [
    { value: Math.floor(total / 86400), label: "jours" },
    { value: Math.floor((total % 86400) / 3600), label: "heures" },
    { value: Math.floor((total % 3600) / 60), label: "minutes" },
    { value: total % 60, label: "secondes" },
  ];
  return (
    <ul className="mt-6 flex justify-center gap-2 sm:mt-8 sm:gap-5" aria-label="Temps restant avant l'ouverture">
      {parts.map((part) => (
        <li key={part.label} className="w-[4.2rem] rounded-2xl bg-cream-50 py-3 text-center sm:w-24 sm:py-4">
          <span className="block font-display text-3xl text-ink tabular-nums sm:text-5xl">{pad(part.value)}</span>
          <span className="mt-1 block text-[0.6rem] uppercase tracking-[0.18em] text-ink-400">{part.label}</span>
        </li>
      ))}
    </ul>
  );
}

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/**
 * Formulaire de commande des coffrets de Noël. Il envoie la commande au Worker
 * (POST /api/noel), qui réserve les coffrets et crée le paiement SumUp : le
 * visiteur est alors redirigé vers la page de paiement. L'ouverture à l'heure
 * prévue et le stock sont contrôlés par le serveur ; le compte à rebours n'est
 * qu'un affichage recalé sur son horloge.
 */
export function NoelOrderForm() {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [slotId, setSlotId] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const errorRef = useRef<HTMLParagraphElement>(null);

  // Horloge : heure du serveur au chargement, puis écoulement local.
  const [clock, setClock] = useState<{ serverNow: number; localAt: number } | null>(null);
  const [nowMs, setNowMs] = useState(0);
  const [remaining, setRemaining] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let serverNow = Date.now();
      try {
        const response = await fetch("/api/noel", { cache: "no-store" });
        if (response.ok) {
          const body = (await response.json()) as { now: string; remaining?: Record<string, number> };
          serverNow = Date.parse(body.now) || serverNow;
          if (!cancelled && body.remaining) setRemaining(body.remaining);
        }
      } catch {
        /* en développement, l'API n'existe pas : on garde l'horloge locale */
      }
      if (cancelled) return;
      setClock({ serverNow, localAt: Date.now() });
      setNowMs(Date.now());
    })();
    const timer = isGated ? window.setInterval(() => setNowMs(Date.now()), 1000) : undefined;
    // Retour depuis la page de paiement avec le bouton « précédent » : on réactive le formulaire.
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) setStatus("idle");
    };
    window.addEventListener("pageshow", onShow);
    return () => {
      cancelled = true;
      if (timer) window.clearInterval(timer);
      window.removeEventListener("pageshow", onShow);
    };
  }, []);

  // En cas d'erreur, on ramène le message à l'écran (le formulaire est long sur téléphone).
  useEffect(() => {
    if (status === "error") errorRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [status, message]);

  // « Commander ce coffret » depuis la fiche produit : on ajoute un exemplaire (sauf s'il est épuisé).
  useEffect(() => {
    const onAdd = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (typeof id !== "string" || remaining?.[id] === 0) return;
      setQuantities((current) => (current[id] ? current : { ...current, [id]: 1 }));
    };
    window.addEventListener("noel:add", onAdd);
    return () => window.removeEventListener("noel:add", onAdd);
  }, [remaining]);

  const now = clock ? clock.serverNow + (nowMs - clock.localAt) : null;
  const opensAt = noel.opensAt ? Date.parse(noel.opensAt) : null;
  const closesAt = endsAt ? Date.parse(endsAt) : null;

  const total = noel.products.reduce((sum, product) => sum + (quantities[product.id] ?? 0) * product.priceCents, 0);
  const maxFor = (product: (typeof noel.products)[number]) => Math.min(product.maxPerOrder, remaining?.[product.id] ?? product.maxPerOrder);
  const setQuantity = (id: string, max: number, value: number) =>
    setQuantities((current) => ({ ...current, [id]: Math.min(max, Math.max(0, value)) }));

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (total === 0) {
      setStatus("error");
      setMessage("Choisissez au moins un coffret.");
      return;
    }
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus("sending");
    setMessage("");
    try {
      const response = await fetch("/api/noel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nom: String(data.get("nom") ?? ""),
          telephone: String(data.get("telephone") ?? ""),
          email: String(data.get("email") ?? ""),
          quantites: quantities,
          creneau: slotId,
          confirmation: data.get("confirmation") === "on",
          botcheck: data.get("botcheck") === "on",
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; paymentUrl?: string; remaining?: Record<string, number> };
      if (response.ok && body.paymentUrl) {
        setStatus("redirecting");
        window.location.assign(body.paymentUrl);
        return;
      }
      if (body.remaining) {
        setRemaining(body.remaining);
        // Les quantités choisies ne sont plus disponibles : on les ramène au stock restant.
        setQuantities((current) =>
          Object.fromEntries(Object.entries(current).map(([id, qty]) => [id, Math.min(qty, body.remaining?.[id] ?? qty)])),
        );
      }
      setMessage(body.error ?? "");
    } catch {
      setMessage("");
    }
    setStatus("error");
  }

  if (isGated && now === null) {
    return <p className="py-10 text-center text-sm text-ink-400">Chargement…</p>;
  }

  if (now !== null && opensAt !== null && now < opensAt) {
    return (
      <div className="py-6 text-center" role="status">
        <p className="eyebrow text-gold-dark">Ouverture des commandes</p>
        <h3 className="mt-3 text-3xl text-ink sm:mt-4 sm:text-4xl">{dateTime(noel.opensAt as string)}</h3>
        <Countdown remaining={opensAt - now} />
        <p className="mx-auto mt-8 max-w-sm text-sm leading-relaxed text-ink-500">
          Le formulaire s&apos;ouvrira automatiquement à l&apos;heure indiquée, il n&apos;y a rien à actualiser.
        </p>
      </div>
    );
  }

  if (now !== null && closesAt !== null && now >= closesAt) {
    return (
      <div className="py-6 text-center" role="status">
        <h3 className="text-4xl text-ink">Les commandes sont closes</h3>
        <p className="mx-auto mt-5 max-w-sm text-sm leading-relaxed text-ink-500">
          Merci pour votre intérêt. Pour toute question, contactez-moi au {contact.phoneDisplay}.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8 sm:space-y-12">
      <input type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

      <fieldset>
        <legend className="flex items-center gap-3 font-display text-[1.35rem] text-ink sm:gap-4 sm:text-[1.7rem]">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink font-sans text-xs text-cream sm:h-9 sm:w-9">1</span>
          Vos informations
        </legend>
        <div className="mt-4 grid gap-4 sm:mt-6 sm:grid-cols-2 sm:gap-5">
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="nom">Nom et prénom *</label>
            <input id="nom" name="nom" required autoComplete="name" className={`mt-2.5 ${fieldClass}`} />
          </div>
          <div>
            <label className={labelClass} htmlFor="telephone">Numéro de téléphone *</label>
            <input id="telephone" name="telephone" type="tel" required autoComplete="tel" className={`mt-2.5 ${fieldClass}`} />
          </div>
          <div>
            <label className={labelClass} htmlFor="email">Adresse e-mail *</label>
            <input id="email" name="email" type="email" required autoComplete="email" className={`mt-2.5 ${fieldClass}`} />
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend className="flex items-center gap-3 font-display text-[1.35rem] text-ink sm:gap-4 sm:text-[1.7rem]">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink font-sans text-xs text-cream sm:h-9 sm:w-9">2</span>
          Votre commande
        </legend>
        <ul className="mt-4 space-y-3 sm:mt-6 sm:space-y-4">
          {noel.products.map((product) => {
            const quantity = quantities[product.id] ?? 0;
            return (
              <li key={product.id} className="rounded-2xl border border-ink/12 bg-cream-50 p-4 sm:p-5">
                <p id={`q-${product.id}`} className="text-[0.88rem] leading-snug text-ink sm:text-[0.95rem]">{product.question}</p>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="font-display text-lg text-gold-dark sm:text-xl">
                    {euro(product.priceCents)} <span className="font-sans text-[0.72rem] text-ink-400">l&apos;unité</span>
                    {remaining && remaining[product.id] === 0 ? (
                      <span className="ml-3 rounded-full bg-ink px-3 py-1 align-middle font-sans text-[0.6rem] uppercase tracking-[0.16em] text-cream">Épuisé</span>
                    ) : remaining && remaining[product.id] <= LOW_STOCK ? (
                      <span className="ml-3 align-middle font-sans text-[0.7rem] uppercase tracking-[0.14em] text-ink-500">Plus que {remaining[product.id]}</span>
                    ) : null}
                  </p>
                  <div className="flex shrink-0 items-center gap-2.5 sm:gap-3" role="group" aria-labelledby={`q-${product.id}`}>
                  <button
                    type="button"
                    onClick={() => setQuantity(product.id, maxFor(product), quantity - 1)}
                    disabled={quantity === 0}
                    aria-label={`Retirer un ${product.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-ink/20 text-xl text-ink transition-colors hover:bg-ink hover:text-cream disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-ink"
                  >
                    −
                  </button>
                  <output aria-live="polite" className="w-7 text-center font-display text-2xl sm:w-8 sm:text-3xl text-ink tabular-nums">{quantity}</output>
                  <button
                    type="button"
                    onClick={() => setQuantity(product.id, maxFor(product), quantity + 1)}
                    disabled={quantity >= maxFor(product)}
                    aria-label={`Ajouter un ${product.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-ink/20 text-xl text-ink transition-colors hover:bg-ink hover:text-cream disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-ink"
                  >
                    +
                  </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 flex items-baseline justify-between border-t border-ink/10 pt-4 font-display text-xl text-ink sm:mt-5 sm:pt-5 sm:text-2xl">
          <span>Total</span>
          <span className="text-gold-dark" aria-live="polite">{euro(total)}</span>
        </p>
      </fieldset>

      <fieldset>
        <legend className="flex items-center gap-3 font-display text-[1.35rem] text-ink sm:gap-4 sm:text-[1.7rem]">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink font-sans text-xs text-cream sm:h-9 sm:w-9">3</span>
          Choix du retrait
        </legend>
        <p className="mt-3 text-[0.85rem] text-ink-500 sm:mt-4 sm:text-sm">
          Où et quand souhaitez-vous récupérer votre commande&nbsp;? Merci de sélectionner un seul créneau de retrait.
        </p>
        <div className="mt-4 space-y-5 sm:mt-6 sm:space-y-8">
          {noel.pickups.map((pickup) => (
            <div key={pickup.id}>
              <p className="eyebrow text-gold-dark">{pickup.place}</p>
              <div className="mt-2 grid gap-2 sm:mt-3 sm:grid-cols-2 sm:gap-3">
                {pickup.slots.map((slot) => {
                  const active = slot.id === slotId;
                  return (
                    <label
                      key={slot.id}
                      className={cn(
                        "relative flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 pr-9 transition-all duration-300 sm:flex-col sm:items-start sm:justify-start sm:gap-0 sm:rounded-2xl sm:px-5 sm:py-4 sm:pr-5",
                        active
                          ? "border-ink bg-ink text-cream shadow-[0_12px_30px_-12px_rgba(27,22,19,0.45)]"
                          : "border-ink/12 bg-cream-50 text-ink-700 hover:border-ink/35",
                      )}
                    >
                      <input
                        type="radio"
                        name="creneau"
                        value={slot.id}
                        checked={active}
                        required
                        onChange={() => setSlotId(slot.id)}
                        className="sr-only"
                      />
                      <span className="font-display text-[1.05rem] leading-tight sm:text-xl">{slot.label}</span>
                      <span className={cn("shrink-0 whitespace-nowrap text-[0.82rem] sm:mt-0.5 sm:text-sm", active ? "text-cream/70" : "text-ink-400")}>{slot.time}</span>
                      <span aria-hidden className={cn("absolute right-3.5 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full transition-colors sm:right-4 sm:top-4 sm:translate-y-0", active ? "bg-gold-light" : "bg-ink/10")} />
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-ink/12 bg-cream-50 p-4 text-[0.85rem] sm:gap-4 sm:p-5 sm:text-[0.92rem] leading-relaxed text-ink-700">
        <input type="checkbox" name="confirmation" required className="mt-1 h-5 w-5 shrink-0 accent-ink" />
        <span>{noel.confirmation} *</span>
      </label>

      <div className="contents sm:flex sm:items-center sm:justify-between sm:gap-5 sm:border-t sm:border-ink/10 sm:pt-8">
        <p className="text-xs leading-relaxed text-ink-400 max-sm:-mt-3 sm:max-w-xs">
          Paiement sécurisé par SumUp. Vos informations servent seulement à traiter votre commande.
        </p>
        {/* Sur téléphone le bouton flotte dès qu'un coffret est choisi (on a alors déjà dépassé le haut du formulaire). */}
        <div className={cn("max-sm:-mt-3 sm:static", total > 0 && "sticky bottom-3 z-10")}>
        <button
          type="submit"
          disabled={status === "sending" || status === "redirecting"}
          className="group inline-flex w-full shrink-0 items-center justify-center gap-3 rounded-full bg-ink px-9 py-4 text-[0.74rem] shadow-[0_14px_30px_-10px_rgba(27,22,19,0.55)] sm:w-auto sm:py-4.5 sm:shadow-none font-medium uppercase tracking-[0.2em] text-cream transition-colors duration-500 hover:bg-gold-dark disabled:cursor-wait disabled:opacity-60"
        >
          {status === "sending" ? "Un instant…" : status === "redirecting" ? "Redirection vers le paiement…" : total > 0 ? `Payer ${euro(total)}` : "Payer ma commande"}
          <span aria-hidden className="transition-transform duration-500 group-hover:translate-x-1">&rarr;</span>
        </button>
        </div>
      </div>

      <p ref={errorRef} aria-live="polite" className="min-h-6 scroll-mb-24 text-sm text-red-800">
        {status === "error"
          ? message || `L'envoi a échoué. Réessayez, ou contactez-moi au ${contact.phoneDisplay} ou à ${contact.email}.`
          : ""}
      </p>
    </form>
  );
}
