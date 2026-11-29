"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Photo } from "@/content/site";
import { euro } from "@/lib/noel";
import { Reveal } from "./Reveal";

export type NoelProductItem = {
  id: string;
  name: string;
  priceCents: number;
  photos: Photo[];
  description?: string;
  contentsTitle?: string;
  contents?: string[];
};

/**
 * Les coffrets de Noël : une carte par produit (deux photos), et au clic une fiche
 * avec toutes les photos à faire défiler. Le bouton « Commander » ajoute un coffret
 * au formulaire (événement « noel:add », écouté par NoelOrderForm) et y descend.
 */
export function NoelProducts({ items, note }: { items: NoelProductItem[]; note: string }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const item = items.find((candidate) => candidate.id === openId) ?? null;
  const close = useCallback(() => setOpenId(null), []);

  const order = useCallback(
    (id: string) => {
      window.dispatchEvent(new CustomEvent("noel:add", { detail: id }));
      close();
      window.setTimeout(() => document.getElementById("commande")?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    },
    [close],
  );

  return (
    <>
      <ul className="grid gap-4 sm:gap-8 md:grid-cols-2 lg:gap-12">
        {items.map((product, index) => (
          <Reveal as="li" key={product.id} delay={index * 120}>
            <article className="relative overflow-hidden rounded-3xl bg-cream-50 shadow-[0_30px_80px_-50px_rgba(27,22,19,0.35)] sm:rounded-[1.75rem]">
              {/* Téléphone : les deux photos côte à côte. Écran large : grande photo + vignette. */}
              <div className="grid aspect-[2/1] grid-cols-2 gap-1 overflow-hidden bg-sand sm:relative sm:block sm:aspect-[4/5]">
                <div className="relative sm:absolute sm:inset-0">
                  <Image
                    src={product.photos[0].src}
                    alt={product.photos[0].alt}
                    fill
                    sizes="(min-width: 1024px) 40vw, (min-width: 768px) 46vw, (min-width: 640px) 92vw, 50vw"
                    className="object-cover object-center"
                  />
                </div>
                {product.photos[1] ? (
                  <div className="relative sm:absolute sm:bottom-4 sm:right-4 sm:h-[34%] sm:w-[26%] sm:overflow-hidden sm:rounded-2xl sm:border-4 sm:border-cream-50 sm:shadow-lg">
                    <Image src={product.photos[1].src} alt={product.photos[1].alt} fill sizes="(min-width: 640px) 12vw, 50vw" className="object-cover object-center" />
                  </div>
                ) : null}
              </div>
              <div className="flex items-end justify-between gap-4 p-4 sm:gap-6 sm:p-7 lg:p-9">
                <div>
                  <h2 className="text-[1.2rem] leading-tight text-ink sm:text-[1.7rem] lg:text-[2rem]">{product.name}</h2>
                  <p className="mt-1.5 text-[0.68rem] font-medium uppercase tracking-[0.16em] text-gold-dark">
                    Voir les photos ({product.photos.length}) +
                  </p>
                </div>
                <p className="shrink-0 font-display text-2xl text-gold-dark sm:text-3xl">{euro(product.priceCents)}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpenId(product.id)}
                aria-haspopup="dialog"
                aria-label={`Voir les photos et commander : ${product.name}`}
                className="absolute inset-0 z-10 cursor-pointer rounded-[inherit]"
              />
            </article>
          </Reveal>
        ))}
      </ul>

      {item ? <ProductSheet item={item} note={note} onClose={close} onOrder={() => order(item.id)} /> : null}
    </>
  );
}

function ProductSheet({ item, note, onClose, onOrder }: { item: NoelProductItem; note: string; onClose: () => void; onOrder: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const count = item.photos.length;

  const go = useCallback(
    (target: number) => {
      const el = track.current;
      if (!el) return;
      const next = (target + count) % count;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    },
    [count],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") go(index + 1);
      if (event.key === "ArrowLeft") go(index - 1);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, go, index]);

  const arrowClass =
    "absolute top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-cream/90 text-ink shadow transition-colors hover:bg-ink hover:text-cream sm:flex";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/80 backdrop-blur-sm sm:items-center sm:p-6"
      style={{ animation: "fade-in 0.3s ease-out both" }}
      onClick={onClose}
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-t-3xl bg-cream shadow-2xl sm:rounded-3xl" onClick={(event) => event.stopPropagation()}>
        <button
          type="button"
          onClick={onClose}
          autoFocus
          className="absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-cream/90 text-xl text-ink shadow transition-colors hover:bg-ink hover:text-cream"
        >
          <span className="sr-only">Fermer</span>
          <span aria-hidden>&times;</span>
        </button>

        <div className="max-h-[94svh] overflow-y-auto">
        <div className="relative">
          <div
            ref={track}
            onScroll={(event) => {
              const el = event.currentTarget;
              setIndex(Math.round(el.scrollLeft / el.clientWidth));
            }}
            className="hide-scrollbar flex snap-x snap-mandatory overflow-x-auto"
          >
            {item.photos.map((photo, i) => (
              <div key={photo.src} className="relative aspect-[4/5] max-h-[46svh] min-w-full snap-center bg-sand sm:max-h-[58svh]">
                <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 640px) 32rem, 100vw" className="object-cover" priority={i === 0} />
              </div>
            ))}
          </div>

          {count > 1 ? (
            <>
              <button type="button" onClick={() => go(index - 1)} className={`${arrowClass} left-3`}>
                <span className="sr-only">Photo précédente</span>
                <span aria-hidden>&larr;</span>
              </button>
              <button type="button" onClick={() => go(index + 1)} className={`${arrowClass} right-3`}>
                <span className="sr-only">Photo suivante</span>
                <span aria-hidden>&rarr;</span>
              </button>
              <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5" aria-hidden>
                {item.photos.map((photo, i) => (
                  <span key={photo.src} className={`h-1.5 rounded-full transition-all duration-300 ${i === index ? "w-5 bg-cream" : "w-1.5 bg-cream/55"}`} />
                ))}
              </div>
            </>
          ) : null}
        </div>

        <div className="p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-[1.35rem] leading-tight text-ink sm:text-[1.7rem]">{item.name}</h2>
            <p className="shrink-0 font-display text-2xl text-gold-dark">{euro(item.priceCents)}</p>
          </div>
          {item.description ? <p className="mt-3 text-[0.95rem] leading-relaxed text-ink-700">{item.description}</p> : null}
          {item.contents?.length ? (
            <div className="mt-4 rounded-2xl bg-cream-50 p-4">
              <p className="eyebrow text-gold-dark">{item.contentsTitle ?? "Ce que contient le coffret"}</p>
              <ul className="mt-3 space-y-2 text-[0.9rem] text-ink-700">
                {item.contents.map((line) => (
                  <li key={line} className="flex gap-3">
                    <span aria-hidden className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="mt-4 text-[0.85rem] text-ink-500">{note}</p>
          <button
            type="button"
            onClick={onOrder}
            className="mt-5 inline-flex w-full items-center justify-center gap-3 rounded-full bg-ink px-8 py-3.5 text-[0.74rem] font-medium uppercase tracking-[0.2em] text-cream transition-colors duration-500 hover:bg-gold-dark"
          >
            Commander ce coffret
            <span aria-hidden>&rarr;</span>
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}
