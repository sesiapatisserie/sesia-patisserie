import type { Metadata } from "next";
import Image from "next/image";
import { Button } from "@/components/Button";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { about, photos, socials } from "@/content/site";

export const metadata: Metadata = {
  title: "À propos",
  description:
    "Chloé, 20 ans, pâtissière passionnée : CAP pâtissier, CAP chocolatier-confiseur et une année en Italie dans de grands hôtels. Découvrez l'univers de Sesia Pâtisserie.",
  alternates: { canonical: "/a-propos" },
};

export default function AProposPage() {
  return (
    <>
      {/* Ouverture claire : portrait en arche */}
      <section className="relative overflow-hidden bg-blush/50 pt-32 pb-8 sm:pb-16 lg:pt-40 lg:pb-28">
        <div
          aria-hidden
          className="pointer-events-none absolute -left-40 -top-32 h-[38rem] w-[38rem] rounded-full opacity-70 blur-3xl"
          style={{ background: "radial-gradient(circle, rgba(248,244,238,0.95), rgba(248,244,238,0) 70%)" }}
        />
        <div className="container-page relative grid items-center gap-8 sm:gap-14 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6">
            <p
              className="eyebrow flex items-center gap-4 text-gold-dark"
              style={{ animation: "fade-up 1s cubic-bezier(0.22,1,0.36,1) 150ms both" }}
            >
              <span aria-hidden className="h-px w-10 bg-current opacity-60" />
              {about.eyebrow}
            </p>
            <h1
              className="mt-4 text-[clamp(2.4rem,7.5vw,6rem)] sm:mt-6 leading-[0.96] text-ink"
              style={{ animation: "fade-up 1.1s cubic-bezier(0.22,1,0.36,1) 250ms both" }}
            >
              Rencontrez notre <em className="text-gold-dark">pâtissière</em>
            </h1>
            <p
              className="mt-4 max-w-md text-[1rem] leading-[1.7] text-ink-700/80 sm:mt-8 sm:text-[1.0625rem] sm:leading-[1.8]"
              style={{ animation: "fade-up 1.1s cubic-bezier(0.22,1,0.36,1) 380ms both" }}
            >
              {about.lead}
            </p>
            <div
              className="mt-6 flex flex-col gap-3 sm:mt-10 sm:flex-row sm:gap-4"
              style={{ animation: "fade-up 1.1s cubic-bezier(0.22,1,0.36,1) 500ms both" }}
            >
              <Button href="/commander">Commander</Button>
              <Button href="/creations" variant="outline">
                Nos créations
              </Button>
            </div>
          </div>

          <div className="relative hidden sm:block lg:col-span-6" style={{ animation: "fade-in 1.4s cubic-bezier(0.22,1,0.36,1) 200ms both" }}>
            <div className="relative ml-auto aspect-[4/5] w-[62%] sm:w-[80%] overflow-hidden rounded-t-full rounded-b-[2rem] shadow-[0_50px_90px_-50px_rgba(27,22,19,0.55)]">
              <Image
                src={photos.chloeApropos.src}
                alt={photos.chloeApropos.alt}
                fill
                preload
                sizes="(min-width: 1024px) 40vw, 80vw"
                className="object-cover object-[center_25%]"
              />
            </div>
            <div className="absolute bottom-[8%] left-0 aspect-square w-[36%] overflow-hidden rounded-full border-[6px] border-[#f2e7e1] shadow-[0_30px_60px_-30px_rgba(27,22,19,0.6)]">
              <Image src={photos.chloeTarte.src} alt={photos.chloeTarte.alt} fill sizes="(min-width: 1024px) 16vw, 36vw" className="object-cover object-[center_30%]" />
            </div>
          </div>
        </div>
      </section>

      {/* Histoire */}
      <section className="bg-cream py-10 sm:py-20 lg:py-36">
        <div className="container-page grid gap-6 sm:gap-16 lg:grid-cols-12 lg:gap-20">
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-32">
              <Reveal>
                <div className="relative aspect-[2/1] overflow-hidden rounded-3xl sm:aspect-[3/4] sm:rounded-t-full sm:rounded-b-[1.75rem]">
                  <Image
                    src={photos.chloeDressage.src}
                    alt={photos.chloeDressage.alt}
                    fill
                    sizes="(min-width: 1024px) 38vw, 100vw"
                    className="object-cover object-[center_30%]"
                  />
                </div>
              </Reveal>
            </div>
          </div>

          <div className="lg:col-span-7 lg:pt-10">
            <Reveal>
              <p className="font-display text-[clamp(1.7rem,4.5vw,3.4rem)] leading-[1.1] text-ink">
                Je m&apos;appelle Chloé, et la pâtisserie est bien plus qu&apos;un métier pour moi&nbsp;:{" "}
                <em className="text-gold-dark">c&apos;est une véritable passion.</em>
              </p>
            </Reveal>

            <div className="mt-6 space-y-4 sm:mt-12 sm:space-y-6">
              {about.paragraphs.map((paragraph, index) => (
                <Reveal key={paragraph} delay={index * 80}>
                  <p className="text-[1rem] leading-[1.75] text-ink-500 sm:text-[1.0625rem] sm:leading-[1.9]">{paragraph}</p>
                </Reveal>
              ))}
            </div>

            <Reveal delay={150}>
              <blockquote className="mt-8 border-l-2 border-gold pl-5 sm:mt-14 sm:pl-7">
                <p className="font-display text-[1.35rem] italic leading-snug text-ink-700 sm:text-[1.75rem]">{about.signature}</p>
                <footer className="eyebrow mt-5 text-gold-dark">— Chloé</footer>
              </blockquote>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Parcours */}
      <section className="grain relative overflow-hidden bg-ink py-10 text-cream sm:py-20 lg:py-32">
        <div className="container-page relative z-10">
          <SectionHeading eyebrow="Parcours" title="Une formation exigeante" tone="light" />
          <ol className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-[1.75rem] bg-cream/10 sm:mt-16 lg:grid-cols-4">
            {about.journey.map((step, index) => (
              <Reveal as="li" key={step.title} delay={index * 100} className="bg-ink">
                <div className="flex h-full flex-col p-4 sm:p-8 lg:p-10">
                  <span className="font-display text-3xl italic text-gold-light/60 sm:text-5xl">0{index + 1}</span>
                  <h3 className="mt-1.5 text-[1.1rem] leading-tight sm:mt-10 sm:text-[1.75rem]">{step.title}</h3>
                  <p className="mt-1.5 text-[0.78rem] leading-snug text-cream/60 sm:mt-3 sm:text-sm sm:leading-relaxed">{step.text}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* En images */}
      <section className="bg-cream py-10 sm:py-20 lg:py-32">
        <div className="container-page">
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {[photos.dressagePoche, photos.chloeSourire, photos.tarteDressageMains, photos.tarteCitronDetail].map(
              (photo, index) => (
                <Reveal key={photo.src} delay={index * 90} className={index % 2 ? "lg:mt-16" : undefined}>
                  <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-sand sm:aspect-[3/4]">
                    <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
                  </div>
                </Reveal>
              ),
            )}
          </div>

          <Reveal>
            <div className="mx-auto mt-10 flex max-w-2xl sm:mt-20 flex-col items-center text-center">
              <p className="eyebrow text-gold-dark">Restons en contact</p>
              <p className="mt-3 font-display text-3xl leading-tight text-ink sm:mt-5 sm:text-5xl">
                Suivez mes créations au quotidien
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2 sm:mt-9 sm:gap-3">
                {socials.map((social) => (
                  <Button key={social.label} href={social.href} variant="outline" arrow={false}>
                    {social.label}
                  </Button>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
