import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";

import { EventFormScreen } from "../../../../../src/components/event-form-screen";
import { LoadingScreen } from "../../../../../src/components/ui";
import { apiFetch } from "../../../../../src/lib/api";
import type { CatalogItem } from "../../../../../src/lib/types";

export default function NewHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [catalog, setCatalog] = useState<CatalogItem[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { apiFetch<CatalogItem[]>("/api/v1/admin/catalog").then(setCatalog).catch((value) => setError(value instanceof Error ? value.message : "Không thể tải danh mục.")); }, []);
  if (error || !catalog || !id) return <LoadingScreen error={error} />;
  return <EventFormScreen assetId={id} catalogItems={catalog} />;
}
