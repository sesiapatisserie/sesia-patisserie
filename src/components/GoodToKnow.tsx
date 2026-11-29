import { goodToKnow } from "@/content/site";
import { Button } from "./Button";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

export function GoodToKnow() {
  return (
    <section className="bg-sand py-10 sm:py-20 lg:py-36">
      <div className="container-page">
        <SectionHeading eyebrow={goodToKnow.eyebrow} title={goodToKnow.title} align="center" />

        <div className="hide-scrollbar -mx-5 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1 sm:mx-0 sm:mt-16 sm:grid sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 md:grid-cols-3 lg:mt-20">
          {goodToKnow.items.map((item, index) => (
            <Reveal key={item.title} delay={index * 110} className="w-[84%] shrink-0 snap-center sm:w-auto">
              <article className="flex h-full flex-col rounded-3xl bg-cream-50 p-5 sm:p-9 lg:p-11">
                <span className="font-display text-3xl italic leading-none text-gold/70 sm:text-5xl">
                  0{index + 1}
                </span>
                <h3 className="mt-2 text-[1.45rem] leading-tight text-ink sm:mt-10 sm:text-[1.9rem]">{item.title}</h3>
                <p className="mt-2 text-[0.9rem] leading-[1.65] text-ink-500 sm:mt-4 sm:text-[0.95rem] sm:leading-[1.8]">{item.text}</p>
              </article>
            </Reveal>
          ))}
        </div>

        <Reveal delay={200}>
          <div className="mx-auto mt-8 flex max-w-2xl sm:mt-16 flex-col items-center text-center">
            <p className="font-display text-xl italic leading-snug text-ink-700 sm:text-2xl">
              {goodToKnow.closing}
            </p>
            <Button href="/commander" className="mt-6 sm:mt-10">
              Obtenir mon devis
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
