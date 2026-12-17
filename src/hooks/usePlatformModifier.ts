import { useSyncExternalStore } from 'react';

type PlatformModifier = '⌘' | 'Ctrl';

const APPLE_PLATFORM_PATTERN = /mac|iphone|ipad|ipod/i;

const subscribeToNothing = () => () => {};

const getPlatformModifier = (): PlatformModifier => {
  const navigatorWithUaData = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = navigatorWithUaData.userAgentData?.platform || navigator.platform || '';
  return APPLE_PLATFORM_PATTERN.test(platform) ? '⌘' : 'Ctrl';
};

/**
 * Returns the label of the primary shortcut modifier: "⌘" on Apple platforms
 * and "Ctrl" elsewhere. The server snapshot is "⌘"; the client corrects it
 * after hydration without a mismatch warning.
 */
export function usePlatformModifier(): PlatformModifier {
  return useSyncExternalStore(subscribeToNothing, getPlatformModifier, () => '⌘');
}
