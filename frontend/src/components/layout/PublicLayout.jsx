import React from 'react';
import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { Footer } from './Footer';
import { BackendOfflineBanner } from '../common/BackendOfflineBanner';

export const PublicLayout = () => {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] text-gray-900 font-sans selection:bg-amber-100 selection:text-navy-900">
      <BackendOfflineBanner />
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};
