import { Hero } from '@/components/Hero';
import { SnippetShowcase } from '@/components/SnippetShowcase';
import { FeatureBento } from '@/components/FeatureBento';
import { LiveFormSandbox } from '@/components/LiveFormSandbox';
import { FaqAccordion } from '@/components/FaqAccordion';
import { SectionHeading } from '@/components/SectionHeading';
import { Reveal } from '@/components/Reveal';

const STEPS = [
  {
    n: '01',
    title: 'Paste one script tag',
    body: 'Add a single line to your site. It works with any stack, from plain HTML to Next.js and WordPress.',
  },
  {
    n: '02',
    title: 'Knows your site automatically',
    body: 'It reads your pages on its own and keeps up when they change. Add documents for anything that is not online.',
  },
  {
    n: '03',
    title: 'Configure right inside chat',
    body: 'Unlock admin mode with your password, then adjust colours, pointer speed, voice and tone by asking.',
  },
];

export default function Home() {
  return (
    <>
      <Hero />

      <section id="how-it-works" className="scroll-mt-16 py-20 sm:py-28">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <Reveal>
            <SectionHeading
              index="01"
              label="How it works"
              title="Live on your site in three steps."
              description="No SDK to learn and nothing to host on your side. Pick your stack, copy the line and you are done."
            />
          </Reveal>

          <div className="mt-14 grid border-t border-[#E4E6EB] md:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 0.08} className="border-b border-[#E4E6EB] py-8 md:border-b-0 md:border-l md:px-8 md:first:border-l-0 md:first:pl-0">
                <p className="font-mono text-xs text-[#1D4ED8]">{s.n}</p>
                <h3 className="tracking-display mt-4 text-xl font-semibold">{s.title}</h3>
                <p className="mt-2.5 text-[15px] leading-relaxed text-[#525866]">{s.body}</p>
              </Reveal>
            ))}
          </div>

          <Reveal delay={0.1} className="mt-16">
            <SnippetShowcase />
          </Reveal>
        </div>
      </section>

      <section id="capabilities" className="scroll-mt-16 py-20 sm:py-28">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <Reveal>
            <SectionHeading
              index="02"
              label="Capabilities"
              title="It answers, shows and does."
              description="One assistant that understands your content, sees the page and completes tasks, within limits you set."
            />
          </Reveal>
          <div className="mt-14">
            <FeatureBento />
          </div>
        </div>
      </section>

      <section id="sandbox" className="scroll-mt-16 py-20 sm:py-28">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <Reveal>
            <SectionHeading
              index="03"
              label="Live form"
              title="Watch it fill a real form — right here."
              description="This page is the demo. Send a prompt and the assistant in the corner moves the pointer, fills the fields and submits."
            />
          </Reveal>
          <Reveal delay={0.08} className="mt-14">
            <LiveFormSandbox />
          </Reveal>
        </div>
      </section>

      <section id="faq" className="scroll-mt-16 py-20 sm:py-28">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <Reveal>
            <SectionHeading index="04" label="FAQ" title="Questions, answered." />
          </Reveal>
          <div className="mt-12 md:ml-[224px]">
            <FaqAccordion />
          </div>
        </div>
      </section>
    </>
  );
}
