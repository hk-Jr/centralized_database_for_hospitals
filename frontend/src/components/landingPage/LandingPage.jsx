import React from 'react';
import Navbar from './Navbar';
import Hero from './Hero';
import AboutSection from './AboutSection';
import ObjectivesSection from './ObjectivesSection';
import HowItWorksSection from './HowItWorksSection';
import SecuritySection from './SecuritySection';
import CtaSection from './CtaSection';
import Footer from './Footer';
import SignUpModal from './SignUpModal';
import './LandingPage.css';

export default function LandingPage({
  user,
  isModalOpen,
  authNotice,
  onOpenModal,
  onPrimaryAction,
  onCloseModal,
  onClearNotice,
  onAuthSuccess,
  onSignOut,
  onGoToDashboard,
}) {
  return (
    <div className="landing-page">
      {/* Top Navigation */}
      <Navbar
        onSignUpClick={onOpenModal}
        onGoToDashboard={onGoToDashboard}
        user={user}
        onSignOut={onSignOut}
      />

      {/* Main Landing Page Content */}
      <main id="main-content" className="landing-main-content">
        {/* 1. Hero Section */}
        <Hero onSignUpClick={onPrimaryAction} user={user} />

        {/* 2. About the Project */}
        <AboutSection />

        {/* 3. Key Objectives */}
        <ObjectivesSection />

        {/* 4. How the Platform Works */}
        <HowItWorksSection onSignUpClick={onPrimaryAction} />

        {/* 5. Security & Privacy */}
        <SecuritySection />

        {/* 6. Call to Action */}
        <CtaSection onSignUpClick={onPrimaryAction} user={user} />
      </main>

      {/* Footer */}
      <Footer />

      {/* Google Authentication & Role Onboarding Modal */}
      <SignUpModal
        key={user?.id || 'guest'}
        isOpen={isModalOpen}
        onClose={onCloseModal}
        user={user}
        authNotice={authNotice}
        onClearNotice={onClearNotice}
        onAuthSuccess={onAuthSuccess}
        onSignOut={onSignOut}
        onGoToDashboard={() => {
          onCloseModal();
          onGoToDashboard();
        }}
      />
    </div>
  );
}
