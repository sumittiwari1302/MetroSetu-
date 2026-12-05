import { InterchangeNavigator } from '@/features/interchange/InterchangeNavigator';

export function InterchangePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6">
        <span className="inline-block rounded-full bg-[#FFF1F6] px-3 py-1 text-xs font-semibold text-[#E83E8C]">
          District Court (Civil Court) Hub
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#252525] sm:text-3xl">
          District Court Interchange Guide
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-[#64748B]">
          Step-by-step transfer instructions between the elevated Pink Line (Line 3) and the
          Purple / Aqua Lines at District Court, including QR/NCMC ticket reminders and
          accessibility notes.
        </p>
      </div>

      <InterchangeNavigator />
    </div>
  );
}
