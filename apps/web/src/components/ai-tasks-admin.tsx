"use client";

import { type FormEvent, useState } from "react";

import { AI_PROVIDERS, AI_TASKS, type AiConnectionView, type AiTaskView, type AiUsageView } from "@/lib/ai/providers";

import { formatWhen, sendJson } from "./ai-admin-shared";

type UsageSummary = { total: number; ok: number; inputTokens: number; outputTokens: number; users: number };

const numberFormatter = new Intl.NumberFormat("vi-VN");

function connectionLabel(connection: AiConnectionView) {
  const notes = [
    !connection.enabled ? "đang tắt" : "",
    connection.lastTest ? (connection.lastTest.ok ? "" : "kiểm tra lỗi") : "chưa kiểm tra",
  ].filter(Boolean);
  return `${connection.name} · ${AI_PROVIDERS[connection.provider].label} · ${connection.model}${notes.length ? ` (${notes.join(", ")})` : ""}`;
}

export function AiTasksAdmin({ initialTask, connections, usage, summary }: { initialTask: AiTaskView; connections: AiConnectionView[]; usage: AiUsageView[]; summary: UsageSummary }) {
  const [task, setTask] = useState(initialTask);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const meta = AI_TASKS[task.key];

  function update(values: Partial<AiTaskView>) {
    setTask((current) => ({ ...current, ...values }));
    setError("");
    setSaved("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    const result = await sendJson<AiTaskView>(`/api/v1/admin/ai/tasks/${task.key}`, "PUT", {
      enabled: task.enabled,
      primaryConnectionId: task.primaryConnectionId,
      fallbackConnectionId: task.fallbackConnectionId,
      dailyLimitPerUser: task.dailyLimitPerUser,
      extraInstructions: task.extraInstructions,
    });
    setSaving(false);
    if (result.ok && result.data) { setTask(result.data); setSaved("Đã lưu cấu hình."); } else setError(result.message);
  }

  const primary = connections.find((connection) => connection.id === task.primaryConnectionId);

  return (
    <div className="space-y-6">
      <form className="form-section asset-form" onSubmit={save}>
        <div className="form-section-heading"><span>01</span><div><h2>{meta.label}</h2><p>{meta.description}</p></div></div>
        {connections.length === 0 ? <p className="field-warning">Chưa có kết nối AI nào. Hãy thêm ở thẻ “Kết nối AI” trước.</p> : null}
        <div className="form-grid">
          <label className="checkbox-field full-field"><input checked={task.enabled} onChange={(event) => update({ enabled: event.target.checked })} type="checkbox" /> Bật tính năng cho người dùng</label>
          <label className="full-field">Kết nối chính
            <select onChange={(event) => update({ primaryConnectionId: event.target.value || null })} value={task.primaryConnectionId ?? ""}>
              <option value="">Chưa chọn</option>
              {connections.map((connection) => <option key={connection.id} value={connection.id}>{connectionLabel(connection)}</option>)}
            </select>
            {primary && !primary.enabled ? <span className="field-warning">Kết nối chính đang tắt: hệ thống sẽ dùng kết nối dự phòng nếu có.</span> : null}
          </label>
          <label className="full-field">Kết nối dự phòng
            <select onChange={(event) => update({ fallbackConnectionId: event.target.value || null })} value={task.fallbackConnectionId ?? ""}>
              <option value="">Không dùng</option>
              {connections.filter((connection) => connection.id !== task.primaryConnectionId).map((connection) => <option key={connection.id} value={connection.id}>{connectionLabel(connection)}</option>)}
            </select>
            <small className="text-muted-foreground">Dùng khi kết nối chính lỗi, hết hạn mức hoặc đang tắt.</small>
          </label>
          <label>Số lượt mỗi người mỗi ngày
            <input max={1000} min={1} onChange={(event) => update({ dailyLimitPerUser: Number(event.target.value) })} required type="number" value={task.dailyLimitPerUser} />
            <small className="text-muted-foreground">Chỉ tính lượt đọc thành công.</small>
          </label>
          <label className="full-field">Ghi chú thêm cho AI
            <textarea maxLength={2000} onChange={(event) => update({ extraInstructions: event.target.value })} placeholder="VD: Hóa đơn EVN hoặc nước sạch thì xếp vào Hóa đơn điện nước." rows={3} value={task.extraInstructions} />
            <small className="text-muted-foreground">Không bắt buộc. Gửi kèm mỗi lần đọc ảnh.</small>
          </label>
        </div>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {saved ? <p className="status" role="status">{saved}</p> : null}
        <div className="form-actions">
          <button className="primary-button" disabled={saving} type="submit">{saving ? "Đang lưu…" : "Lưu cấu hình"}</button>
        </div>
      </form>

      <section className="records-panel">
        <div className="records-toolbar"><strong>7 ngày gần nhất</strong></div>
        <dl className="ai-usage-summary">
          <div><dt>Lượt gọi AI</dt><dd>{numberFormatter.format(summary.total)}</dd></div>
          <div><dt>Thành công</dt><dd>{numberFormatter.format(summary.ok)}</dd></div>
          <div><dt>Người dùng</dt><dd>{numberFormatter.format(summary.users)}</dd></div>
          <div><dt>Token vào / ra</dt><dd>{numberFormatter.format(summary.inputTokens)} / {numberFormatter.format(summary.outputTokens)}</dd></div>
        </dl>
      </section>

      <section className="records-panel">
        <div className="records-toolbar"><strong>Nhật ký gần đây</strong><span>{usage.length} lượt mới nhất</span></div>
        {usage.length === 0 ? <p className="document-empty">Chưa có lượt dùng nào.</p> : (
          <div className="overflow-x-auto">
            <table className="ai-usage-table">
              <thead><tr><th scope="col">Lúc</th><th scope="col">Người dùng</th><th scope="col">Kết nối</th><th scope="col">Kết quả</th><th scope="col">Thời gian</th><th scope="col">Token</th></tr></thead>
              <tbody>
                {usage.map((row) => (
                  <tr key={row.id}>
                    <td>{formatWhen(row.createdAt)}</td>
                    <td>{row.userName}</td>
                    <td>{row.connectionName}<small>{row.model}</small></td>
                    <td>{row.ok ? <span className="status">Thành công</span> : <><span className="status warning">Lỗi</span><small>{row.errorMessage}</small></>}</td>
                    <td>{(row.durationMs / 1000).toFixed(1)} giây</td>
                    <td>{row.inputTokens !== null ? `${numberFormatter.format(row.inputTokens)} / ${numberFormatter.format(row.outputTokens ?? 0)}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
