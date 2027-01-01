import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import HomePage from './HomePage.jsx';
import AboutPage from './AboutPage.jsx';
import FeaturesPage from './FeaturesPage.jsx';
import HowItWorksPage from './HowItWorksPage.jsx';
import FaqPage from './FaqPage.jsx';

const PATH_TO_SECTION = {
  '/': 'home',
  '/about': 'about',
  '/features': 'features',
  '/how-it-works': 'how-it-works',
  '/faq': 'faq',
};

export default function LandingPage({ onOpenNotice }) {
  const { pathname } = useLocation();

  useEffect(() => {
    const sectionId = PATH_TO_SECTION[pathname] || 'home';
    if (sectionId === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [pathname]);

  return (
    <div>
      <section id="home" className="scroll-mt-20">
        <HomePage onOpenNotice={onOpenNotice} />
      </section>

      <section
        id="about"
        className="scroll-mt-20 border-t border-blue-100/80 dark:border-blue-500/15"
      >
        <AboutPage onOpenNotice={onOpenNotice} />
      </section>

      <section
        id="features"
        className="scroll-mt-20 border-t border-blue-100/80 dark:border-blue-500/15"
      >
        <FeaturesPage />
      </section>

      <section
        id="how-it-works"
        className="scroll-mt-20 border-t border-blue-100/80 dark:border-blue-500/15"
      >
        <HowItWorksPage onOpenNotice={onOpenNotice} />
      </section>

      <section
        id="faq"
        className="scroll-mt-20 border-t border-blue-100/80 dark:border-blue-500/15"
      >
        <FaqPage onOpenNotice={onOpenNotice} />
      </section>
    </div>
  );
}
