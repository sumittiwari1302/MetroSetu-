import { AssistantPanel } from '@/features/assistant/AssistantPanel';
import { useRouter } from '@/router/RouterContext';

export function AssistantPage() {
  const { navigate } = useRouter();

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#FFF1F6] px-3 py-1 text-xs font-semibold text-[#E83E8C]">
            <img src="/assets/google-gemini.svg" alt="Google Gemini" className="h-4 w-4" />
            <span>Snap + Speak AI Assistant</span>
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#252525] sm:text-3xl">
            Multilingual Commuter Assistant
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#64748B]">
            Ask by text, voice, or photo in English, Marathi, or Hindi. Extracted plates, fares,
            and station names always require your confirmation before applying.
          </p>
        </div>
      </div>

      <AssistantPanel
        onNavigate={(tab) => {
          if (tab === 'stations') navigate('/explore');
          else if (tab === 'interchange') navigate('/interchange');
          else if (tab === 'shuttles') navigate('/shuttles');
          else if (tab === 'fare') navigate('/fare-shield');
        }}
      />
    </div>
  );
}
