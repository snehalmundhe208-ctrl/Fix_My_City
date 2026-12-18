import React from 'react';
import { Outlet } from 'react-router-dom';
import { TopBar } from './TopBar';
import { Header } from './Header';
import { Footer } from './Footer';
import { BackendOfflineBanner } from '../common/BackendOfflineBanner';
import { CityAssistChat } from '../common/CityAssistChat';

export const PublicLayout = () => {
  return (
    <div className="min-h-screen flex flex-col bg-portal-bg text-portal-text font-sans selection:bg-amber-100 selection:text-navy-900">
      <BackendOfflineBanner />
      <TopBar />
      <Header />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>
      <Footer />
      <CityAssistChat />
    </div>
  );
};
