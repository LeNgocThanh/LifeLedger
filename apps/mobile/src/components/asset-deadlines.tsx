import { DEADLINE_NAMES, DEADLINE_TERMS, extendDeadline } from "@qlts/domain";
import { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

import { apiFetch } from "../lib/api";
import { describeDaysLeft, getDaysLeft, getToday } from "../lib/deadline";
import { formatDate } from "../lib/format";
import { syncReminderNotifications } from "../lib/reminder-notifications";
import type { AssetDeadline } from "../lib/types";
import { colors } from "../theme";
import { Button, ChoiceChips, EmptyNote, ErrorMessage, Field, TextAction } from "./ui";

const termLabels = DEADLINE_TERMS.map((term) => term.label);

function DeadlineForm({ deadline, isSaving, onCancel, onSubmit }: {
  deadline?: AssetDeadline;
  isSaving: boolean;
  onCancel: () => void;
  onSubmit: (values: { name: string; dueDate: string }) => void;
}) {
  const [name, setName] = useState(deadline?.name ?? "");
  const [dueDate, setDueDate] = useState(deadline?.dueDate ?? "");
  const today = getToday();

  function chooseTerm(label: string) {
    const term = DEADLINE_TERMS.find((option) => option.label === label);
    if (term) setDueDate(extendDeadline(deadline?.dueDate ?? null, today, term.months));
  }

  return (
    <View style={styles.form}>
      {deadline ? null : <ChoiceChips label="Chọn nhanh" onChange={setName} options={DEADLINE_NAMES} value={name} />}
      <Field label="Tên giấy tờ" maxLength={100} onChangeText={setName} placeholder="Ví dụ: Đăng kiểm" value={name} />
      <Field keyboardType="numbers-and-punctuation" label="Ngày hết hạn" onChangeText={setDueDate} placeholder="YYYY-MM-DD" value={dueDate} />
      <ChoiceChips label={deadline && deadline.dueDate > today ? "Cộng thêm từ hạn cũ" : "Tính từ hôm nay"} onChange={chooseTerm} options={termLabels} value="" />
      <View style={styles.actions}>
        <Button compact disabled={isSaving} label="Hủy" onPress={onCancel} style={styles.action} variant="secondary" />
        <Button compact disabled={isSaving} label={isSaving ? "Đang lưu..." : "Lưu"} onPress={() => onSubmit({ name: name.trim(), dueDate: dueDate.trim() })} style={styles.action} />
      </View>
    </View>
  );
}

/** Hạn giấy tờ của một tài sản: xem, thêm, gia hạn và xóa ngay trong trang chi tiết. */
export function AssetDeadlines({ assetId, canManage, deadlines, onChanged }: { assetId: string; canManage: boolean; deadlines: AssetDeadline[]; onChanged: () => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  function open(target: string | null) {
    setError("");
    setEditing(target);
  }

  async function send(method: "POST" | "PATCH" | "DELETE", deadlineId?: string, values?: { name: string; dueDate: string }) {
    setError("");
    if (values && !values.name) return setError("Hãy nhập tên giấy tờ.");
    if (values && !/^\d{4}-\d{2}-\d{2}$/.test(values.dueDate)) return setError("Ngày hết hạn cần có dạng YYYY-MM-DD.");
    setIsSaving(true);
    try {
      await apiFetch(`/api/v1/assets/${assetId}/deadlines${deadlineId ? `/${deadlineId}` : ""}`, {
        method,
        ...(values ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) } : {}),
      });
      setEditing(null);
      onChanged();
      void syncReminderNotifications().catch(() => undefined);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Không thể lưu hạn giấy tờ.");
    } finally {
      setIsSaving(false);
    }
  }

  function confirmDelete(deadline: AssetDeadline) {
    Alert.alert("Xóa hạn giấy tờ?", `Sẽ không nhắc "${deadline.name}" nữa.`, [
      { text: "Hủy", style: "cancel" },
      { text: "Xóa", style: "destructive", onPress: () => void send("DELETE", deadline.id) },
    ]);
  }

  return (
    <View>
      {deadlines.map((deadline) => {
        if (editing === deadline.id) {
          return <DeadlineForm deadline={deadline} isSaving={isSaving} key={deadline.id} onCancel={() => open(null)} onSubmit={(values) => void send("PATCH", deadline.id, values)} />;
        }
        const daysLeft = getDaysLeft(deadline.dueDate);
        return (
          <View key={deadline.id} style={styles.row}>
            <View style={styles.text}>
              <Text style={styles.name}>{deadline.name}</Text>
              <Text style={[styles.meta, daysLeft <= 30 && styles.due]}>{formatDate(`${deadline.dueDate}T00:00:00`)} · {describeDaysLeft(daysLeft)}</Text>
            </View>
            {canManage && !isSaving ? (
              <View style={styles.rowActions}>
                <TextAction label="Gia hạn" onPress={() => open(deadline.id)} />
                <TextAction danger label="Xóa" onPress={() => confirmDelete(deadline)} />
              </View>
            ) : null}
          </View>
        );
      })}
      {deadlines.length === 0 && editing !== "new" ? <EmptyNote>Thêm đăng kiểm, bảo hiểm hoặc hợp đồng để được nhắc trước.</EmptyNote> : null}
      <ErrorMessage message={error} />
      {canManage && editing === "new" ? <DeadlineForm isSaving={isSaving} onCancel={() => open(null)} onSubmit={(values) => void send("POST", undefined, values)} /> : null}
      {canManage && editing !== "new" ? <Button compact disabled={isSaving} icon="add" label="Thêm hạn giấy tờ" onPress={() => open("new")} style={styles.add} variant="secondary" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  actions: { flexDirection: "row", gap: 10 },
  action: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  rowActions: { flexDirection: "row", gap: 18 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: colors.ink, fontSize: 15, fontWeight: "600" },
  meta: { color: colors.muted, fontSize: 13 },
  due: { color: colors.warning, fontWeight: "600" },
  add: { marginTop: 8 },
});
