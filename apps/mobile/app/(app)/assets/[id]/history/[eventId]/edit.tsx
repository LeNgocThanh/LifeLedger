import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";

import { EventFormScreen } from "../../../../../../src/components/event-form-screen";
import { LoadingScreen } from "../../../../../../src/components/ui";
import { apiFetch } from "../../../../../../src/lib/api";
import type { AssetDetail, AssetEvent, CatalogItem } from "../../../../../../src/lib/types";

export default function EditHistoryScreen() {
  const { id, eventId } = useLocalSearchParams<{ id: string; eventId: string }>();
  const [event, setEvent] = useState<AssetEvent | null>(null);
  const [catalog, setCatalog] = useState<CatalogItem[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!id || !eventId) return;
    Promise.all([apiFetch<AssetDetail>(`/api/v1/assets/${id}`), apiFetch<CatalogItem[]>("/api/v1/admin/catalog")])
      .then(([asset, items]) => { const selected = asset.events.find((value) => value.id === eventId); if (!selected) throw new Error("Không tìm thấy lịch sử."); setEvent(selected); setCatalog(items); })
      .catch((value) => setError(value instanceof Error ? value.message : "Không thể tải lịch sử."));
  }, [id, eventId]);
  if (error || !event || !catalog || !id) return <LoadingScreen error={error} />;
  return <EventFormScreen assetId={id} catalogItems={catalog} event={event} />;
}
