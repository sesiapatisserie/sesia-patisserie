import Image from "next/image";
import { Button } from "@/components/Button";
import { PromoGate } from "@/components/PromoGate";
import { Reveal } from "@/components/Reveal";
import { photos } from "@/content/site";
import { euro, noel } from "@/lib/noel";

/**
 * Encart de Noël de la page d'accueil. Absent quand noel.json → active vaut false,
 * et masqué automatiquement après promoUntil.
 */
export function NoelBanner() {
  if (!noel.active) return null;
  const { banner } = noel.promo;

  return (
    <PromoGate>
      <section aria-labelledby="encart-noel" className="bg-sand py-10 sm:py-20 lg:py-28">
        <div className="container-page">
          <Reveal>
            <div className="grid items-center gap-6 overflow-hidden rounded-3xl bg-ink p-6 text-cream sm:gap-10 sm:p-12 lg:grid-cols-12 lg:gap-12 lg:p-16">
              <div className="lg:col-span-7">
                <p className="eyebrow flex items-center gap-4 text-gold-light">
                  <span aria-hidden className="h-px w-10 bg-current opacity-60" />
                  {banner.eyebrow}
                </p>
                <h2 id="encart-noel" className="mt-4 text-[clamp(1.9rem,4.6vw,3.8rem)] sm:mt-6 leading-[1.05] text-cream">
                  {banner.title}
                </h2>
                <p className="mt-4 max-w-xl text-[0.95rem] leading-[1.7] sm:mt-6 sm:text-[1.0625rem] sm:leading-[1.8] text-cream/70">{banner.text}</p>
                <ul className="mt-6 space-y-2 border-t border-cream/15 pt-4 sm:mt-8 sm:space-y-3 sm:pt-6">
                  {noel.products.map((product) => (
                    <li key={product.id} className="flex items-baseline justify-between gap-6 text-[0.98rem] text-cream/85">
                      <span>{product.name}</span>
                      <span className="shrink-0 font-display text-2xl text-gold-light">{euro(product.priceCents)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-col gap-3 sm:mt-9 sm:gap-5 sm:flex-row sm:items-center">
                  <Button href="/noel" variant="light">
                    {banner.cta}
                  </Button>
                  <p className="text-sm text-cream/55">{banner.note}</p>
                </div>
              </div>

              <div className="relative order-first mx-auto grid w-full max-w-md grid-cols-2 gap-2 sm:order-none sm:gap-4 lg:col-span-5">
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl sm:aspect-[3/4] sm:rounded-t-full sm:rounded-b-2xl">
                  <Image
                    src={photos.noelCoffrets.src}
                    alt={photos.noelCoffrets.alt}
                    fill
                    sizes="(min-width: 1024px) 18vw, 40vw"
                    className="object-cover object-[center_72%]"
                  />
                </div>
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl sm:mt-10 sm:aspect-[3/4]">
                  <Image
                    src={photos.noelDuo2.src}
                    alt={photos.noelDuo2.alt}
                    fill
                    sizes="(min-width: 1024px) 18vw, 40vw"
                    className="object-cover object-center"
                  />
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </PromoGate>
  );
}
