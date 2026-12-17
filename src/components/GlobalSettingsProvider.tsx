'use client';

import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import useSWR from 'swr';
import { getGlobalSettings, updateGlobalSettings } from '@/lib/api';
import { DEFAULT_BRAND_COLOR } from '@/lib/brand';
import type { GlobalSettings, SignupPolicySettings } from '@/types';

/** Public settings, plus the sign-up domain list that the server returns to global admins only. */
export type GlobalSettingsView = GlobalSettings & Partial<SignupPolicySettings>;

export const DEFAULT_GLOBAL_SETTINGS: GlobalSettings = {
  appName: 'Lean Coffee',
  brandColor: DEFAULT_BRAND_COLOR,
  defaultVotesPerUser: 3,
  defaultDiscussionMinutes: 5,
  minDiscussionMinutes: 1,
  maxDiscussionMinutes: 10,
  wrappedSlideSeconds: 7,
  wrappedMusicEnabled: true,
};

const GLOBAL_SETTINGS_KEY = '/api/global-settings';
const BRAND_COLOR_STORAGE_KEY = 'lean-coffee-brand-color';

interface GlobalSettingsContextValue {
  settings: GlobalSettingsView;
  isLoading: boolean;
  saveSettings: (changes: Partial<GlobalSettingsView>) => Promise<GlobalSettingsView>;
}

const GlobalSettingsContext = createContext<GlobalSettingsContextValue | null>(null);

const applyBrandColor = (color: string) => {
  document.documentElement.style.setProperty('--primary-blue', color);
};

export function GlobalSettingsProvider({ children }: { children: React.ReactNode }) {
  const { data, isLoading, mutate } = useSWR(GLOBAL_SETTINGS_KEY, getGlobalSettings, {
    revalidateOnFocus: false,
  });
  const settings = data ?? DEFAULT_GLOBAL_SETTINGS;

  // Apply the last known brand color first, so a custom color does not flash the default.
  useEffect(() => {
    const cachedColor = window.localStorage.getItem(BRAND_COLOR_STORAGE_KEY);
    if (cachedColor) applyBrandColor(cachedColor);
  }, []);

  useEffect(() => {
    if (!data) return;
    applyBrandColor(data.brandColor);
    window.localStorage.setItem(BRAND_COLOR_STORAGE_KEY, data.brandColor);
    document.title = data.appName;
  }, [data]);

  const saveSettings = useCallback(
    async (changes: Partial<GlobalSettingsView>) => {
      const updated = await updateGlobalSettings(changes);
      await mutate(updated, { revalidate: false });
      return updated;
    },
    [mutate],
  );

  const value = useMemo(
    () => ({ settings, isLoading, saveSettings }),
    [settings, isLoading, saveSettings],
  );

  return <GlobalSettingsContext.Provider value={value}>{children}</GlobalSettingsContext.Provider>;
}

export function useGlobalSettings() {
  const context = useContext(GlobalSettingsContext);
  if (!context) {
    throw new Error('useGlobalSettings must be used within a GlobalSettingsProvider');
  }
  return context;
}
