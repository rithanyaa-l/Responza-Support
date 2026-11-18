import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { UploadProvider } from '@/features/media/UploadProvider';
import { useMediaList, useTemplateSummary } from '@/features/templates/hooks';
import { Footer } from './Footer';
import { Header } from './Header';
import { HelpModal } from './HelpModal';
import { Hero } from './Hero';
import { ProfileModal } from './ProfileModal';

export function AppShell() {
  const [help, setHelp] = useState(false);
  const [profile, setProfile] = useState(false);
  const summary = useTemplateSummary();
  const media = useMediaList();
  const templates = summary.data?.stats.templates ?? 0;
  const count = (k: 'video' | 'doc') => (media.data ?? []).filter((m) => m.kind === k).length;
  const { pathname } = useLocation();

  // The original stylesheet hides the hero on the library pages via body[data-page].
  useEffect(() => {
    document.body.dataset.page = pathname === '/videos' ? 'videos' : pathname === '/documents' ? 'docs' : pathname === '/' ? 'home' : 'admin';
  }, [pathname]);

  return (
    <UploadProvider>
      <Header templateCount={templates} onHelp={() => setHelp(true)} onProfile={() => setProfile(true)} />
      <Hero templates={templates} videos={count('video')} documents={count('doc')} />
      <Outlet />
      <Footer onProfile={() => setProfile(true)} />
      <HelpModal open={help} onClose={() => setHelp(false)} />
      <ProfileModal open={profile} onClose={() => setProfile(false)} />
    </UploadProvider>
  );
}
