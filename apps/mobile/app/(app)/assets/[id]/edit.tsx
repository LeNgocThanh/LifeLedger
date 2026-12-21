import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";

import { AssetFormScreen } from "../../../../src/components/asset-form-screen";
import { LoadingScreen } from "../../../../src/components/ui";
import { apiFetch } from "../../../../src/lib/api";
import type { AssetDetail } from "../../../../src/lib/types";

export default function EditAssetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [asset, setAsset] = useState<AssetDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    apiFetch<AssetDetail>(`/api/v1/assets/${id}`).then(setAsset).catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Không thể tải tài sản."));
  }, [id]);

  if (error || !asset) return <LoadingScreen error={error} />;
  return <AssetFormScreen assetId={asset.id} initialValues={asset} />;
}
