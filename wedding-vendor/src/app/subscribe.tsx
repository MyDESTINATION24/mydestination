import React from 'react';
import { Redirect } from 'expo-router';
import Plans from '@/components/Plans';
import { hasPlan, homeFor, isApproved, useAuth } from '@/lib/auth';

/** The plans page for an approved vendor without an active plan: the workspace opens after payment. */
export default function Subscribe() {
  const { token, vendor } = useAuth();
  if (!token) return <Redirect href="/login" />;
  if (!isApproved(vendor) || hasPlan(vendor)) return <Redirect href={homeFor(vendor) as any} />;
  return <Plans edges={['top', 'bottom']} />;
}
