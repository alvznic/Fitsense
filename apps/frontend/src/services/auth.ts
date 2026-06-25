// Temporary in-memory storage to avoid forcing a native rebuild just for testing!
// Replace this with actual AsyncStorage when you are ready to run `npx expo run:android`

const memoryStore: Record<string, string> = {};

const TOKEN_KEY = '@fitsense_auth_token';
const USER_KEY = '@fitsense_user_data';

export const saveAuthToken = async (token: string) => {
  memoryStore[TOKEN_KEY] = token;
  console.log("✅ TOKEN SUCCESSFULLY STORED IN MEMORY:", token.substring(0, 20) + "...");
};

export const getAuthToken = async (): Promise<string | null> => {
  return memoryStore[TOKEN_KEY] || null;
};

export const removeAuthToken = async () => {
  delete memoryStore[TOKEN_KEY];
};

export const saveUser = async (user: any) => {
  memoryStore[USER_KEY] = JSON.stringify(user);
};

export const getUser = async (): Promise<any | null> => {
  const userStr = memoryStore[USER_KEY];
  if (userStr) {
    return JSON.parse(userStr);
  }
  return null;
};

export const removeUser = async () => {
  delete memoryStore[USER_KEY];
};
