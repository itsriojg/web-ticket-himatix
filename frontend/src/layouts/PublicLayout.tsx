import { Outlet } from 'react-router-dom';
import { PublicNavbar } from '@/components/PublicNavbar';
import { PublicFooter } from '@/components/PublicFooter';
import { SiteBackground } from '@/components/SiteBackground';
import { FloatingWhatsApp } from '@/components/FloatingWhatsApp';

export function PublicLayout() {
  return (
    <div className="relative flex min-h-screen flex-col">
      <SiteBackground veil="medium" />
      <PublicNavbar />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <PublicFooter />
      <FloatingWhatsApp />
    </div>
  );
}
