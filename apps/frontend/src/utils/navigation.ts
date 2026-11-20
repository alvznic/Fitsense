import { router } from 'expo-router';

/**
 * Safely navigates back if there is a screen in the history stack,
 * otherwise navigates to a fallback route to avoid unhandled 'GO_BACK' errors.
 */
export function safeBack(fallbackRoute: string = '/(customers)/(tabs)') {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallbackRoute as any);
  }
}
