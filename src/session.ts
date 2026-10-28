import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const KEY = "userId";

export const saveUserId = (id: string): Promise<void> => {
  if (Platform.OS === "web") {
    localStorage.setItem(KEY, id);
    return Promise.resolve();
  }
  return SecureStore.setItemAsync(KEY, id);
};

export const getUserId = (): Promise<string | null> => {
  if (Platform.OS === "web") return Promise.resolve(localStorage.getItem(KEY));
  return SecureStore.getItemAsync(KEY);
};

export const clearUserId = (): Promise<void> => {
  if (Platform.OS === "web") {
    localStorage.removeItem(KEY);
    return Promise.resolve();
  }
  return SecureStore.deleteItemAsync(KEY);
};
