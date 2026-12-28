import React from 'react';
import { Outlet } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Header } from './Header';
import { Footer } from './Footer';
import { BackendOfflineBanner } from '../common/BackendOfflineBanner';
import { DemoModeBanner } from '../common/DemoModeBanner';
import { CityAssistChat } from '../common/CityAssistChat';

export const PublicLayout = () => {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#F3ECE2] text-[#191C1E] font-sans selection:bg-[#4A3F35] selection:text-white">
        <DemoModeBanner />
        <BackendOfflineBanner />
        <Header />
        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          <Outlet />
        </main>
        <Footer />
        <CityAssistChat />
      </div>
    </MotionConfig>
  );
};
