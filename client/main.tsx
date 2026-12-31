import React, { useEffect, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { DashboardApp } from './components/dashboard/DashboardApp';
import { OverlayCanvas, parseOverlayQueryParams } from './components/overlay/OverlayCanvas';
import { useTrackerStream } from './hooks/useTrackerStream';

const ObsOverlayPage: React.FC = () => {
  const { state, activeEvent } = useTrackerStream();
  const queryOverrides = useMemo(() => parseOverlayQueryParams(window.location.search), []);

  useEffect(() => {
    document.documentElement.classList.add('obs-transparent');
    document.body.classList.add('obs-transparent');
    document.body.classList.remove('dashboard-mode');
    return () => {
      document.documentElement.classList.remove('obs-transparent');
      document.body.classList.remove('obs-transparent');
    };
  }, []);

  if (!state) {
    return null;
  }

  const isBackdrop = (queryOverrides.layout ?? state.overlayConfig.layout) === 'backdrop';

  return (
    <div className={isBackdrop ? 'inline-block bg-transparent p-0' : 'inline-block bg-transparent p-3'}>
      <OverlayCanvas state={state} activeEvent={activeEvent} overrideConfig={queryOverrides} />
    </div>
  );
};

const RootRouter: React.FC = () => {
  const isOverlay = window.location.pathname.startsWith('/overlay');

  useEffect(() => {
    if (!isOverlay) {
      document.body.classList.add('dashboard-mode');
    }
  }, [isOverlay]);

  return isOverlay ? <ObsOverlayPage /> : <DashboardApp />;
};

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RootRouter />
  </React.StrictMode>
);
