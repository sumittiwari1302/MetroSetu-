import { CheckCircle2, ShieldCheck, Sparkles, TrainFront, WifiOff } from 'lucide-react';

const TECH_STACK = [
  { name: 'React + TypeScript + Vite', detail: 'Modular PWA frontend with strict type safety' },
  { name: 'Tailwind CSS', detail: 'Clean responsive UI with Devanagari typography' },
  { name: 'Node.js + Express + Zod', detail: 'Schema-validated REST APIs & deterministic fare math' },
  { name: 'Google Gemini', detail: 'Multilingual intent routing & multimodal Snap + Speak' },
] as const;

const TEAM = [
  { name: 'Sumit Tiwari', handle: 'sumittiwari1302', role: 'Backend, Datasets & Fare Engine' },
  { name: 'Khushi Shah', handle: 'shahkhushi0307', role: 'Frontend Architecture, Shuttles & Multimodal UI' },
  { name: 'Rudraabhishek Sharma', handle: 'rudraabhishek-collab', role: 'App Shell, Interchange & Station Explorer' },
] as const;

export function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6 lg:px-8">
      <section className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-8">
        <span className="inline-block rounded-full bg-[#FFF1F6] px-3 py-1 text-xs font-semibold text-[#E83E8C]">
          About MetroSetu Pune
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#252525]">
          Your Intelligent Companion for Smarter Metro Travel
        </h1>
        <p className="mt-3 max-w-3xl text-base leading-7 text-[#64748B]">
          MetroSetu Pune bridges the gap between Pune Metro stations and commuters&apos; final
          destinations—combining verified Pink Line station status, District Court interchange
          guidance, PMPML feeder shuttles, and deterministic auto-rickshaw fare protection.
        </p>
      </section>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-[#252525]">The Problem</h2>
          <p className="mt-2 text-sm leading-6 text-[#64748B]">
            Pune Metro commuters—especially on the newly launched Line 3 (Pink Line)—face skipped
            intermediate stations, confusing District Court interchanges, scattered PMPML feeder
            information, and arbitrary auto-rickshaw fare quotes.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-[#252525]">Our Solution</h2>
          <p className="mt-2 text-sm leading-6 text-[#64748B]">
            A unified, multilingual, offline-resilient web companion grounded strictly on verified
            static datasets and deterministic tariff calculations—never fabricating live arrival
            times or AI-guessed fares.
          </p>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold text-[#252525]">Core Innovations</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: TrainFront, title: 'Verified Station Status', text: 'Explicitly separates operational, skipped, and unverified stops.' },
            { icon: ShieldCheck, title: 'Deterministic Fare Shield', text: 'Backend RTA tariff math with zero AI hallucination.' },
            { icon: Sparkles, title: 'Snap + Speak Confirmation', text: 'Mandatory user review before applying OCR/voice values.' },
            { icon: WifiOff, title: 'Offline-First Data', text: 'Lightweight static JSON datasets for weak-signal stations.' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-5">
                <Icon className="h-5 w-5 text-[#E83E8C]" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-bold text-[#252525]">{item.title}</h3>
                <p className="mt-1 text-xs leading-5 text-[#64748B]">{item.text}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6">
        <h2 className="text-xl font-bold text-[#252525]">Technology Stack</h2>
        <div className="mt-4 flex flex-wrap items-center gap-6 border-b border-slate-200 pb-5">
          <img src="/assets/google-gemini.svg" alt="Google Gemini" className="h-7 w-auto" />
          <img src="/assets/google-maps.svg" alt="Google Maps Platform" className="h-7 w-auto" />
          <img src="/assets/google-cloud.svg" alt="Google Cloud" className="h-7 w-auto" />
        </div>
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {TECH_STACK.map((tech) => (
            <div key={tech.name} className="flex items-start gap-2.5 rounded-xl bg-white p-4">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#E83E8C]" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-[#252525]">{tech.name}</p>
                <p className="text-xs text-[#64748B]">{tech.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold text-[#252525]">Team</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {TEAM.map((member) => (
            <div key={member.handle} className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-base font-bold text-[#252525]">{member.name}</p>
              <p className="text-xs font-semibold text-[#E83E8C]">@{member.handle}</p>
              <p className="mt-2 text-xs text-[#64748B]">{member.role}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
