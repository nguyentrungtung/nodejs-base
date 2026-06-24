import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AdminSidebar } from './AdminSidebar';
import { Header } from './Header';
import { TopProgressBar } from '@shared/ui/top-progress-bar';

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <>
      <TopProgressBar />
      <div className="flex h-screen bg-background overflow-hidden relative">
        <AdminSidebar collapsed={collapsed} />
        <div className="flex flex-1 flex-col min-w-0">
          <Header />
          <main className="flex-1 overflow-auto p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </>
  );
}
