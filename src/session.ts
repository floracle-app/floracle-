import * as SecureStore from "expo-secure-store";

const KEY = "userId";

export const saveUserId = (id: string) => SecureStore.setItemAsync(KEY, id);
export const getUserId = () => SecureStore.getItemAsync(KEY);
export const clearUserId = () => SecureStore.deleteItemAsync(KEY);
