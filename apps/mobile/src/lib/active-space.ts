import * as SecureStore from "expo-secure-store";

const activeSpaceKey = "giasan.active-space-id";

export function getActiveSpaceId() {
  return SecureStore.getItemAsync(activeSpaceKey);
}

export function setActiveSpaceId(spaceId: string) {
  return SecureStore.setItemAsync(activeSpaceKey, spaceId);
}
