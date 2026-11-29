import type { Metadata } from "next";
import { Suspense } from "react";
import { NoelThanks } from "@/components/NoelThanks";

export const metadata: Metadata = {
  title: "Votre commande de Noël",
  robots: { index: false, follow: false },
};

export default function NoelMerciPage() {
  return (
    <>
      <section className="bg-ink pb-14 pt-36 text-cream lg:pb-20 lg:pt-44">
        <div className="container-page">
          <p className="eyebrow flex items-center gap-4 text-gold-light">
            <span aria-hidden className="h-px w-10 bg-current opacity-60" />
            Noël
          </p>
          <h1 className="mt-7 text-[clamp(2.6rem,5.5vw,4.6rem)] leading-[1.02] text-cream">Votre commande</h1>
        </div>
      </section>
      <section className="bg-cream py-16 lg:py-24">
        <div className="container-page">
          <div className="rounded-[2rem] bg-cream-50 p-6 shadow-[0_30px_80px_-50px_rgba(27,22,19,0.35)] sm:p-12 lg:p-16">
            <Suspense fallback={<p className="py-10 text-center text-sm text-ink-400">Chargement…</p>}>
              <NoelThanks />
            </Suspense>
          </div>
        </div>
      </section>
    </>
  );
}
