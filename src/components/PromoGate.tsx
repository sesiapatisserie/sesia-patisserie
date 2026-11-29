"use client";

import { useEffect, useState, type ReactNode } from "react";
import { promoEnded } from "@/lib/noel";

/**
 * Affiche son contenu tant que la promotion de Noël n'est pas terminée.
 * La date de fin (noel.json → promoUntil) est contrôlée à l'ouverture de la page :
 * le site se remet seul « comme avant » sans nouveau déploiement.
 */
export function PromoGate({ children }: { children: ReactNode }) {
  const [ended, setEnded] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setEnded(promoEnded(Date.now())), 0);
    return () => window.clearTimeout(timer);
  }, []);

  return ended ? null : <>{children}</>;
}
