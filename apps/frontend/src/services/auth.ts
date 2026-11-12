import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'fitsense_auth_token';
const USER_KEY = 'fitsense_user_data';
const SHARED_UNSCOPED_CACHE_KEYS = [
  '@fitsense_body_scans_v1_latest',
  '@fitsense_body_scans_v1',
  '@fitsense_body_scans_v1_guest',
  '@fitsense_onboarding_draft_v1',
  '@fitsense_workout_completed_sets_v1',
  '@fitsense_workout_reminder_prefs_v1',
];

export const saveAuthToken = async (token: string) => {
  try {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    console.log("✅ TOKEN SECURELY STORED IN KEYSTORE:", token.substring(0, 20) + "...");
  } catch (error) {
    console.error('Error securely saving auth token:', error);
  }
};

export const getAuthToken = async (): Promise<string | null> => {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch (error) {
    console.error('Error securely getting auth token:', error);
    return null;
  }
};

export const removeAuthToken = async () => {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch (error) {
    console.error('Error securely removing auth token:', error);
  }
};

const REFRESH_TOKEN_KEY = 'fitsense_refresh_token';

export const saveRefreshToken = async (token: string) => {
  try {
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
  } catch (error) {
    console.error('Error securely saving refresh token:', error);
  }
};

export const getRefreshToken = async (): Promise<string | null> => {
  try {
    return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  } catch (error) {
    console.error('Error securely getting refresh token:', error);
    return null;
  }
};

export const removeRefreshToken = async () => {
  try {
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  } catch (error) {
    console.error('Error securely removing refresh token:', error);
  }
};

export const saveUser = async (user: any) => {
  try {
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
  } catch (error) {
    console.error('Error securely saving user data:', error);
  }
};

export const getUser = async (): Promise<any | null> => {
  try {
    const userStr = await SecureStore.getItemAsync(USER_KEY);
    if (userStr) {
      return JSON.parse(userStr);
    }
    return null;
  } catch (error) {
    console.error('Error securely getting user data:', error);
    return null;
  }
};

export const removeUser = async () => {
  try {
    await SecureStore.deleteItemAsync(USER_KEY);
  } catch (error) {
    console.error('Error securely removing user data:', error);
  }
};

export const getUserScopedKey = async (
  baseKey: string,
  explicitUserId?: string | number
): Promise<{ key: string; isAuthenticated: boolean; userIdentifier: string | null }> => {
  const direct =
    explicitUserId !== undefined && explicitUserId !== null && String(explicitUserId).trim() !== ''
      ? String(explicitUserId).trim()
      : '';
  if (direct) {
    return {
      key: `${baseKey}_${direct}`,
      isAuthenticated: true,
      userIdentifier: direct,
    };
  }

  try {
    const user = await getUser();
    const rawId = user?.id ?? user?.userId ?? user?.email;
    const normalized =
      rawId !== undefined && rawId !== null && String(rawId).trim() !== ''
        ? String(rawId).trim()
        : '';
    if (normalized) {
      return {
        key: `${baseKey}_${normalized}`,
        isAuthenticated: true,
        userIdentifier: normalized,
      };
    }
  } catch {}

  return {
    key: `${baseKey}_guest`,
    isAuthenticated: false,
    userIdentifier: null,
  };
};

export const clearSharedUnscopedCaches = async (): Promise<void> => {
  await Promise.all(
    SHARED_UNSCOPED_CACHE_KEYS.map((cacheKey) =>
      AsyncStorage.removeItem(cacheKey).catch(() => {})
    )
  );
};

export const persistAuthenticatedSession = async (session: {
  access_token?: string;
  refresh_token?: string;
  user?: any;
}): Promise<void> => {
  await clearSharedUnscopedCaches();
  if (session.access_token) {
    await saveAuthToken(session.access_token);
  }
  if (session.refresh_token) {
    await saveRefreshToken(session.refresh_token);
  }
  if (session.user) {
    await saveUser(session.user);
  }
};

export const clearAuthSession = async (): Promise<void> => {
  await removeAuthToken();
  await removeRefreshToken();
  await removeUser();
  await clearSharedUnscopedCaches();
};
