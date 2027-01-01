import React, { useState } from 'react';
import Header from '../components/layout/Header.jsx';
import Footer from '../components/layout/Footer.jsx';
import Phase5BModal from '../components/shared/Phase5BModal.jsx';
import AmbientBackground from '../components/motion/AmbientBackground.jsx';
import { ScrollProgressBar } from '../components/motion/MotionPrimitives.jsx';

export default function PublicLayout({ children }) {
  const [modal, setModal] = useState({ open: false, title: '', message: '' });

  const openNotice = (title, message) => {
    setModal({ open: true, title, message });
  };

  return (
    <div className="relative flex min-h-screen w-full max-w-full flex-col overflow-x-clip bg-[#F4F8FF] text-[#0b1736] transition-colors duration-300 dark:bg-[#030817] dark:text-slate-100">
      <ScrollProgressBar />
      <AmbientBackground />
      <Header onOpenNotice={openNotice} />
      <main className="relative z-10 flex-1">
        {typeof children === 'function' ? children({ openNotice }) : children}
      </main>
      <div className="relative z-10">
        <Footer />
      </div>
      <Phase5BModal
        open={modal.open}
        title={modal.title}
        message={modal.message}
        onClose={() => setModal({ open: false, title: '', message: '' })}
      />
    </div>
  );
}
