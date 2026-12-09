import { useCan } from '@/auth/useCan';
import { HubCard } from '@/features/home/HubCard';
import { WhyCard } from '@/features/home/WhyCard';
import { FindReply } from '@/features/match/FindReply';
import { useMediaList, useTemplateSummary } from '@/features/templates/hooks';
import { SavedTemplates } from '@/features/templates/SavedTemplates';
import { TemplateForm } from '@/features/templates/TemplateForm';

export function HomePage() {
  const summary = useTemplateSummary();
  const { can } = useCan();
  const media = useMediaList();
  const count = (k: 'video' | 'doc') => (media.data ?? []).filter((m) => m.kind === k).length;

  return (
    <main className="wrap" id="pg-home">
      <WhyCard />
      <div id="view">
        <HubCard videos={count('video')} documents={count('doc')} />
        {can('templates.create') && <TemplateForm modules={summary.data?.moduleOptions ?? []} />}
        <SavedTemplates summary={summary.data} />
        {/* Last section of the page by request; see "Find a reply as the last section" in app.css. */}
        <FindReply />
      </div>
    </main>
  );
}
