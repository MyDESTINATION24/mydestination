import React from 'react';
import { Header, Screen } from '@/components/ui';
import Gallery from '@/components/Gallery';
import ProfileGate from '@/components/ProfileGate';

/**
 * Website WorkManager. Its separate "projects" live only in the browser's storage
 * (the API drops them), so this manages the saved portfolio, albums and videos.
 */
export default function Work() {
  return (
    <>
      <Header title="My Work" subtitle="Portfolio, albums and videos" />
      <ProfileGate>{(p) => <Screen><Gallery profile={p} /></Screen>}</ProfileGate>
    </>
  );
}
