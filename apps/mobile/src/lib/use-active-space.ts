import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { getActiveSpaceId } from "./active-space";
import { apiFetch } from "./api";
import type { SpaceSummary } from "./types";

/** Không gian đang mở. Máy chủ dùng không gian cá nhân khi lựa chọn đã lưu không còn hợp lệ, nên ở đây làm giống vậy. */
export function findActiveSpace(spaces: SpaceSummary[], savedId: string | null) {
  return spaces.find((space) => space.id === savedId) ?? spaces.find((space) => space.type === "personal") ?? null;
}

export function useActiveSpace() {
  const [space, setSpace] = useState<SpaceSummary | null>(null);

  useFocusEffect(useCallback(() => {
    Promise.all([apiFetch<SpaceSummary[]>("/api/v1/spaces"), getActiveSpaceId()])
      .then(([spaces, savedId]) => setSpace(findActiveSpace(spaces, savedId)))
      // Tên không gian chỉ là thông tin phụ; lỗi kết nối đã được danh sách chính báo.
      .catch(() => undefined);
  }, []));

  return space;
}
