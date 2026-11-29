import type { Metadata } from "next";
import Image from "next/image";
import { Button } from "@/components/Button";
import { NoelOrderForm } from "@/components/NoelOrderForm";
import { Reveal } from "@/components/Reveal";
import { photos } from "@/content/site";
import { euro, noel } from "@/lib/noel";

/**
 * Page de réservation des coffrets de Noël.
 * Volontairement hors du menu, du plan du site et des moteurs de recherche
 * tant que la vente n'est pas lancée.
 */
export const metadata: Metadata = {
  title: "Coffrets gourmands de Noël",
  description: "Kit chocolat chaud orange & pop-corn et duo mini pain d'épices & biscuits de Noël : réservez vos coffrets artisanaux.",
  robots: { index: false, follow: false },
};

const productPhotos = {
  "kit-chocolat-chaud": { main: photos.noelCoffrets, second: photos.noelChocolatChaud2 },
  "duo-pain-epices": { main: photos.noelDuo2, second: photos.noelDuo1 },
} as const;

/** Page affichée quand noel.json → active vaut false : plus de formulaire, un renvoi vers la commande sur mesure. */
function NoelClosed() {
  const { closed } = noel.promo;
  return (
    <section className="bg-ink pb-24 pt-40 text-cream lg:pb-32 lg:pt-52">
      <div className="container-page max-w-3xl">
        <p className="eyebrow flex items-center gap-4 text-gold-light">
          <span aria-hidden className="h-px w-10 bg-current opacity-60" />
          Noël
        </p>
        <h1 className="mt-7 text-[clamp(2.6rem,6vw,4.8rem)] leading-[1.04] text-cream">{closed.title}</h1>
        <p className="mt-7 max-w-xl text-[1.0625rem] leading-[1.8] text-cream/70">{closed.text}</p>
        <div className="mt-10">
          <Button href="/commander" variant="light">
            Commander sur mesure
          </Button>
        </div>
      </div>
    </section>
  );
}

export default function NoelPage() {
  if (!noel.active) return <NoelClosed />;
  const [title, accent] = noel.title.split(/ (?=à offrir)/);
  return (
    <>
      <section className="relative isolate overflow-hidden bg-ink pb-10 pt-40 text-cream sm:pb-16 sm:pt-36 lg:pb-24 lg:pt-44">
        <div className="container-page grid items-center gap-8 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-7">
            <p className="eyebrow flex items-center gap-4 text-gold-light" style={{ animation: "fade-up 1s cubic-bezier(0.22,1,0.36,1) 150ms both" }}>
              <span aria-hidden className="h-px w-10 bg-current opacity-60" />
              Noël
            </p>
            <h1
              className="mt-5 text-[clamp(2.2rem,6vw,5.4rem)] sm:mt-7 leading-[1.02] text-cream"
              style={{ animation: "fade-up 1.2s cubic-bezier(0.22,1,0.36,1) 280ms both" }}
            >
              {title}
              {accent ? <em className="text-gold-light">{` ${accent}`}</em> : null}
            </h1>
          </div>
          <div className="hidden lg:col-span-5 lg:block" style={{ animation: "fade-in 1.6s cubic-bezier(0.22,1,0.36,1) 250ms both" }}>
            <div className="relative mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden rounded-t-full rounded-b-[2rem] shadow-[0_60px_100px_-50px_rgba(0,0,0,0.7)] lg:ml-auto lg:mr-0">
              <Image
                src={photos.noelChocolatChaud1.src}
                alt={photos.noelChocolatChaud1.alt}
                fill
                sizes="(min-width: 1024px) 30vw, 80vw"
                className="object-cover object-[center_58%]"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="bg-cream py-8 sm:py-16 lg:py-28">
        <div className="container-page">
          <ul className="grid gap-4 sm:gap-8 md:grid-cols-2 lg:gap-12">
            {noel.products.map((product, index) => {
              const pictures = productPhotos[product.id as keyof typeof productPhotos];
              return (
                <Reveal as="li" key={product.id} delay={index * 120}>
                  <article className="flex overflow-hidden rounded-3xl bg-cream-50 sm:block sm:rounded-[1.75rem] shadow-[0_30px_80px_-50px_rgba(27,22,19,0.35)]">
                    <div className="relative aspect-[4/5] w-[38%] shrink-0 overflow-hidden bg-sand sm:w-auto">
                      <Image
                        src={pictures.main.src}
                        alt={pictures.main.alt}
                        fill
                        sizes="(min-width: 1024px) 40vw, (min-width: 768px) 46vw, (min-width: 640px) 92vw, 40vw"
                        className="object-cover object-center"
                      />
                      <div className="absolute bottom-4 right-4 hidden h-[34%] w-[26%] overflow-hidden rounded-2xl border-4 sm:block border-cream-50 shadow-lg">
                        <Image src={pictures.second.src} alt={pictures.second.alt} fill sizes="12vw" className="object-cover object-center" />
                      </div>
                    </div>
                    <div className="flex flex-1 flex-col justify-center gap-1.5 p-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6 sm:p-7 lg:p-9">
                      <h2 className="text-[1.2rem] leading-tight text-ink sm:text-[1.7rem] lg:text-[2rem]">{product.name}</h2>
                      <p className="shrink-0 font-display text-2xl text-gold-dark sm:text-3xl">{euro(product.priceCents)}</p>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="bg-cream-50 pb-10 sm:pb-20 lg:pb-28">
        <div className="container-page max-w-4xl">
          <Reveal>
            <div className="rounded-3xl bg-cream p-5 shadow-[0_30px_80px_-50px_rgba(27,22,19,0.35)] sm:p-10 lg:p-14">
              <div className="space-y-1.5 text-[0.88rem] leading-relaxed text-ink-500 sm:space-y-2 sm:text-[0.95rem]">
                {noel.notice.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
              <p className="mt-3 text-[0.8rem] text-ink-400 sm:mt-4 sm:text-[0.85rem]">Les champs marqués d&apos;un * sont obligatoires.</p>
              <div className="mt-6 sm:mt-10">
                <NoelOrderForm />
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
