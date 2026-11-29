"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { contact } from "@/content/site";
import { euro, noel } from "@/lib/noel";

type Order = {
  status: "PENDING" | "PAID" | "EXPIRED";
  paymentStatus: string | null;
  totalCents: number;
  lines: { name: string; qty: number }[];
  slot: { place: string; label: string; time: string };
};

type Phase = "loading" | "paid" | "pending" | "failed" | "timeout" | "notfound";

const POLL_MS = 2500;
const MAX_TRIES = 40;

const linkClass =
  "inline-flex items-center justify-center rounded-full px-8 py-4 text-[0.74rem] font-medium uppercase tracking-[0.2em] transition-colors duration-500";

/**
 * Page de retour après le paiement SumUp. Elle ne se fie pas à l'adresse de
 * retour : elle demande au Worker l'état de la commande, qui revérifie le
 * paiement auprès de SumUp.
 */
export function NoelThanks() {
  const ref = useSearchParams().get("ref") ?? "";
  const [phase, setPhase] = useState<Phase>("loading");
  const [order, setOrder] = useState<Order | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;

    async function check(attempt: number) {
      try {
        const response = await fetch(`/api/noel/order?ref=${encodeURIComponent(ref)}`, { cache: "no-store" });
        if (cancelled) return;
        if (response.status === 404) return setPhase("notfound");
        if (response.ok) {
          const body = (await response.json()) as Order;
          setOrder(body);
          if (body.status === "PAID") return setPhase("paid");
          if (body.status === "EXPIRED" || body.paymentStatus === "FAILED") return setPhase("failed");
        }
      } catch {
        /* réseau instable : on réessaie */
      }
      if (attempt >= MAX_TRIES) return setPhase("timeout");
      setPhase("pending");
      timer = window.setTimeout(() => check(attempt + 1), POLL_MS);
    }

    if (ref) void check(1);
    else setTimeout(() => !cancelled && setPhase("notfound"), 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [ref]);

  return (
    <div className="mx-auto max-w-xl py-4 text-center" role="status" aria-live="polite">
      {phase === "loading" || phase === "pending" ? (
        <>
          <span className="mx-auto block h-12 w-12 animate-spin rounded-full border-2 border-ink/15 border-t-gold" aria-hidden />
          <h2 className="mt-8 text-4xl text-ink">Vérification du paiement…</h2>
          <p className="mt-4 text-[1rem] leading-[1.8] text-ink-500">{noel.pendingText}</p>
        </>
      ) : null}

      {phase === "paid" && order ? (
        <>
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-ink text-2xl text-gold-light">✓</span>
          <h2 className="mt-8 text-4xl text-ink">{noel.successTitle}</h2>
          <div className="mt-5 space-y-2 text-[1rem] leading-[1.8] text-ink-500">
            {noel.successText.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          <div className="mt-10 rounded-2xl border border-ink/12 bg-cream-50 p-6 text-left">
            <p className="eyebrow text-gold-dark">Récapitulatif</p>
            <ul className="mt-4 space-y-1.5 text-[0.95rem] text-ink">
              {order.lines.map((line) => (
                <li key={line.name}>
                  {line.qty} × {line.name}
                </li>
              ))}
            </ul>
            <p className="mt-4 border-t border-ink/10 pt-4 text-[0.95rem] text-ink-500">
              Retrait : <span className="text-ink">{order.slot.place}</span> — {order.slot.label}, {order.slot.time}
            </p>
            <p className="mt-2 flex justify-between font-display text-xl text-ink">
              <span>Total payé</span>
              <span className="text-gold-dark">{euro(order.totalCents)}</span>
            </p>
          </div>
          <Link href="/" className={`${linkClass} mt-10 bg-ink text-cream hover:bg-gold-dark`}>
            Retour à l&apos;accueil
          </Link>
        </>
      ) : null}

      {phase === "failed" ? (
        <>
          <h2 className="text-4xl text-ink">Paiement non abouti</h2>
          <p className="mt-5 text-[1rem] leading-[1.8] text-ink-500">{noel.failedText}</p>
          <Link href="/noel" className={`${linkClass} mt-10 bg-ink text-cream hover:bg-gold-dark`}>
            Recommencer ma commande
          </Link>
        </>
      ) : null}

      {phase === "timeout" ? (
        <>
          <h2 className="text-4xl text-ink">Confirmation en attente</h2>
          <p className="mt-5 text-[1rem] leading-[1.8] text-ink-500">
            Nous n&apos;avons pas encore reçu la confirmation de votre paiement. Si vous avez été débité, votre commande sera enregistrée
            automatiquement : vous pouvez fermer cette page. En cas de doute, contactez-moi au {contact.phoneDisplay}.
          </p>
        </>
      ) : null}

      {phase === "notfound" ? (
        <>
          <h2 className="text-4xl text-ink">Commande introuvable</h2>
          <p className="mt-5 text-[1rem] leading-[1.8] text-ink-500">
            Cette adresse ne correspond à aucune commande. Pour toute question, contactez-moi au {contact.phoneDisplay}.
          </p>
          <Link href="/noel" className={`${linkClass} mt-10 border border-ink/20 text-ink hover:bg-ink hover:text-cream`}>
            Voir les coffrets
          </Link>
        </>
      ) : null}
    </div>
  );
}
