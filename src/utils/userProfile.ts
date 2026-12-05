import type { UserProfile } from '../types/fitness';

const USER_PROFILE_KEY = 'userProfile';
const ACTIVE_PLAN_ID_KEY = 'ironflow-active-plan-id-v1';

export function getSavedUserProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(USER_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    if (!parsed || typeof parsed !== 'object' || !parsed.goal) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveUserProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ironflow:local-data-changed'));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function getActivePlanId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_PLAN_ID_KEY);
  } catch {
    return null;
  }
}

export function saveActivePlanId(planId: string | null): void {
  try {
    if (planId) {
      localStorage.setItem(ACTIVE_PLAN_ID_KEY, planId);
    } else {
      localStorage.removeItem(ACTIVE_PLAN_ID_KEY);
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ironflow:local-data-changed'));
    }
  } catch {
    // Ignore storage quota errors
  }
}
