import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { AssetFormScreen } from "../../../../src/components/asset-form-screen";
import { apiFetch } from "../../../../src/lib/api";
import type { AssetDetail } from "../../../../src/lib/types";
import { colors } from "../../../../src/theme";

export default function EditAssetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [asset, setAsset] = useState<AssetDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    apiFetch<AssetDetail>(`/api/v1/assets/${id}`).then(setAsset).catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Không thể tải tài sản."));
  }, [id]);

  if (error) return <View style={styles.center}><Text style={styles.error}>{error}</Text></View>;
  if (!asset) return <View style={styles.center}><ActivityIndicator color={colors.brand} size="large" /></View>;
  return <AssetFormScreen assetId={asset.id} initialValues={asset} />;
}

const styles = StyleSheet.create({ center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 }, error: { color: colors.danger } });
