import { EXPORT_TABLES, listExportPeriods } from "@qlts/domain";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";

import { Button, ChoiceChips, ErrorMessage, Section } from "../../../src/components/ui";
import { getToday } from "../../../src/lib/deadline";
import { downloadExport } from "../../../src/lib/export-file";
import { colors, listStyles, spacing } from "../../../src/theme";

export default function ExportScreen() {
  const params = useLocalSearchParams<{ period?: string }>();
  const periods = listExportPeriods(getToday().slice(0, 7), params.period);
  const [period, setPeriod] = useState<string>(periods.find((item) => item.value === params.period)?.label ?? "Tất cả");
  const [table, setTable] = useState<string>(EXPORT_TABLES[0].label);
  const [pending, setPending] = useState<"xlsx" | "csv" | null>(null);
  const [error, setError] = useState("");

  async function download(format: "xlsx" | "csv") {
    setError("");
    setPending(format);
    try {
      await downloadExport({
        format,
        period: periods.find((item) => item.label === period)?.value ?? "all",
        table: format === "csv" ? EXPORT_TABLES.find((item) => item.label === table)?.key : undefined,
      });
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : "Không thể xuất dữ liệu.");
    } finally {
      setPending(null);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content} style={listStyles.page}>
      <ErrorMessage message={error} />
      <Section title="Thời gian">
        <ChoiceChips onChange={setPeriod} options={periods.map((item) => item.label)} value={period} />
        <Text style={styles.hint}>Áp dụng cho khoản chi và lịch sử tài sản. Tài sản và hạn giấy tờ luôn xuất đầy đủ.</Text>
      </Section>
      <Section title="Excel">
        <Text style={styles.hint}>Một file có đủ mọi bảng, mỗi bảng một trang.</Text>
        <Button disabled={pending !== null} icon="download-outline" label={pending === "xlsx" ? "Đang tạo file..." : "Xuất Excel"} onPress={() => void download("xlsx")} />
      </Section>
      <Section title="CSV">
        <Text style={styles.hint}>Một bảng mỗi lần, dùng để nhập vào phần mềm khác.</Text>
        <ChoiceChips onChange={setTable} options={EXPORT_TABLES.map((item) => item.label)} value={table} />
        <Button disabled={pending !== null} icon="download-outline" label={pending === "csv" ? "Đang tạo file..." : "Xuất CSV"} onPress={() => void download("csv")} variant="secondary" />
      </Section>
      <Text style={styles.hint}>Không gồm mục trong thùng rác và tệp đính kèm.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.gap, padding: spacing.page, paddingBottom: 32 },
  hint: { color: colors.muted, fontSize: 13 },
});
