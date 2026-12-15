import { Suspense, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '../components/layout/Sidebar.jsx';
import { Header } from '../components/layout/Header.jsx';
import { LoadingState } from '../components/common/LoadingState.jsx';
import { GuidedExperienceProvider } from '../guided-experience/GuidedExperienceContext.jsx';

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [alerts, setAlerts] = useState({ count: 0, items: [] });

  return (
    <GuidedExperienceProvider>
      <div className="flex min-h-screen bg-surface-canvas text-content">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <div className="flex min-w-0 flex-1 flex-col">
          <Header
            onOpenMenu={() => setSidebarOpen(true)}
            conflictCount={alerts.count}
            conflictItems={alerts.items}
          />
          <main data-tour="app-main" className="flex-1 overflow-x-hidden">
            <Suspense
              fallback={
                <div className="p-6">
                  <LoadingState message="Loading view…" />
                </div>
              }
            >
              <Outlet context={{ setHeaderAlerts: setAlerts }} />
            </Suspense>
          </main>
        </div>
      </div>
    </GuidedExperienceProvider>
  );
}
