import { storage } from './storage';
import { KEYS, Role } from './auth';

/**
 * The website's driverRegistrationSession: phone, role, registrationId and
 * what each step saved, kept across screens and app restarts.
 */
export type RegSession = {
  phone?: string;
  role?: Role;
  registrationId?: string;
  debugOtp?: string;
  loginMode?: boolean;
  referralCode?: string;
  fullName?: string;
  email?: string;
  gender?: string;
  [key: string]: any;
};

let current: RegSession = {};
let loaded = false;

export async function loadReg(): Promise<RegSession> {
  if (!loaded) {
    current = (await storage.getJSON<RegSession>(KEYS.regSession)) || {};
    loaded = true;
  }
  return current;
}

export function getReg(): RegSession {
  return current;
}

export function saveReg(patch: RegSession, replace = false): RegSession {
  current = replace ? { ...patch } : { ...current, ...patch };
  loaded = true;
  storage.setJSON(KEYS.regSession, current);
  return current;
}

export function clearReg() {
  current = {};
  storage.remove(KEYS.regSession);
}
