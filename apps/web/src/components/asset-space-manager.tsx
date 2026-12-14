"use client";

import { useEffect, useState } from "react";

type AssetSpace = {
  id: string;
  name: string;
  type: "personal" | "family";
  role: "owner" | "manager" | "viewer";
  assigned: boolean;
};

export function AssetSpaceManager({ assetId }: { assetId: string }) {
  const [spaces, setSpaces] = useState<AssetSpace[]>([]);
  const [managingSpaceId, setManagingSpaceId] = useState("");
  const [canManage, setCanManage] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/v1/assets/${assetId}/spaces`).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "Không thể tải không gian của tài sản.");
      setSpaces(result.data.spaces);
      setManagingSpaceId(result.data.managingSpaceId);
      setCanManage(result.data.canManage);
    }).catch((value) => setError(value instanceof Error ? value.message : "Không thể tải không gian của tài sản."));
  }, [assetId]);

  async function toggle(space: AssetSpace) {
    setError("");
    const response = await fetch(`/api/v1/assets/${assetId}/spaces`, {
      method: space.assigned ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spaceId: space.id }),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.message ?? "Không thể cập nhật không gian.");
      return;
    }
    setSpaces((value) => value.map((item) => item.id === space.id ? { ...item, assigned: !item.assigned } : item));
  }

  return <div className="space-y-3">{error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}{spaces.map((space) => <label className="flex items-center justify-between gap-3 rounded-lg border p-3" key={space.id}><span><strong className="block text-sm">{space.name}</strong><small className="text-muted-foreground">{space.id === managingSpaceId ? "Không gian quản lý gốc" : space.type === "family" ? "Gia đình" : "Cá nhân"}</small></span><input checked={space.assigned} disabled={!canManage || space.id === managingSpaceId} onChange={() => void toggle(space)} type="checkbox" /></label>)}</div>;
}
