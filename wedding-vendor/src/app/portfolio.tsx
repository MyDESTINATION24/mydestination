import React from 'react';
import { Card, Header, Screen } from '@/components/ui';
import { PortfolioPhotos } from '@/components/Gallery';
import ProfileGate from '@/components/ProfileGate';

/** Website /wedding/vendor/portfolio. */
export default function Portfolio() {
  return (
    <>
      <Header title="Portfolio" subtitle="Photos couples see on your profile" />
      <ProfileGate>{(p) => <Screen><Card><PortfolioPhotos profile={p} /></Card></Screen>}</ProfileGate>
    </>
  );
}
