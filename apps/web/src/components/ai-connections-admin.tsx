"use client";

import { CircleAlert, CircleCheck, Plus, RefreshCw, Trash2, Zap } from "lucide-react";
import { type FormEvent, useState } from "react";

import { AI_PROVIDER_KEYS, AI_PROVIDERS, type AiConnectionView, type AiNetworkScope, type AiProvider } from "@/lib/ai/providers";

import { formatWhen, sendJson } from "./ai-admin-shared";

type Draft = { id: string | null; name: string; provider: AiProvider; baseUrl: string; model: string; apiKey: string; removeKey: boolean; enabled: boolean };

function ScopeBadge({ scope }: { scope: AiNetworkScope }) {
  return <span className={scope === "INTERNAL" ? "status" : "status warning"}>{scope === "INTERNAL" ? "Nội bộ" : "Public"}</span>;
}

function ConnectionForm({ initial, saved, onCancel, onSaved }: { initial: Draft; saved: AiConnectionView | null; onCancel: () => void; onSaved: (connection: AiConnectionView) => void }) {
  const [draft, setDraft] = useState(initial);
  const [scope, setScope] = useState<AiNetworkScope | null>(saved?.networkScope ?? null);
  const [models, setModels] = useState<string[] | null>(null);
  const [busy, setBusy] = useState<"save" | "models" | null>(null);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const meta = AI_PROVIDERS[draft.provider];
  const keyKept = Boolean(saved?.key.saved) && !draft.apiKey && !draft.removeKey;
  const suggestions = models ?? [...meta.suggestedModels];

  function update(values: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...values }));
    setError("");
    setFields({});
  }

  const problem = (name: string) => fields[name]?.[0] ? <span className="form-error ai-field-problem" role="alert">{fields[name][0]}</span> : null;

  async function inspect(withModels: boolean) {
    if (!withModels && !draft.baseUrl.trim()) return;
    if (withModels) setBusy("models");
    const result = await sendJson<{ networkScope: AiNetworkScope | null; models?: string[] }>("/api/v1/admin/ai/inspect", "POST", {
      connectionId: draft.id, provider: draft.provider, baseUrl: draft.baseUrl, apiKey: draft.apiKey, models: withModels,
    });
    if (withModels) setBusy(null);
    if (result.ok && result.data) {
      setScope(result.data.networkScope);
      if (result.data.models) setModels(result.data.models);
      setFields({});
    } else {
      if (!meta.fixedUrl && result.fields.baseUrl) setScope(null);
      setFields(Object.keys(result.fields).length ? result.fields : { model: [result.message] });
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("save");
    const { id, ...body } = draft;
    const result = await sendJson<AiConnectionView>(id ? `/api/v1/admin/ai/connections/${id}` : "/api/v1/admin/ai/connections", id ? "PUT" : "POST", body);
    setBusy(null);
    if (result.ok && result.data) onSaved(result.data);
    else { setError(result.message); setFields(result.fields); }
  }

  return (
    <form className="form-section asset-form" onSubmit={save}>
      <div className="form-section-heading"><span>{saved ? "Sửa" : "Mới"}</span><div><h2>{saved ? `Sửa “${saved.name}”` : "Thêm kết nối AI"}</h2><p>Khóa API được mã hóa trước khi lưu và không bao giờ gửi xuống trình duyệt hay điện thoại.</p></div></div>
      <div className="form-grid">
        <label>Loại AI
          <select disabled={Boolean(saved)} onChange={(event) => { update({ provider: event.target.value as AiProvider, baseUrl: "", model: "" }); setScope(null); setModels(null); }} value={draft.provider}>
            {AI_PROVIDER_KEYS.map((key) => <option key={key} value={key}>{AI_PROVIDERS[key].label}</option>)}
          </select>
          <small className="text-muted-foreground">{saved ? "Muốn đổi loại thì tạo kết nối mới." : meta.hint}</small>
        </label>
        <label>Tên gợi nhớ <strong>*</strong>
          <input maxLength={100} onChange={(event) => update({ name: event.target.value })} placeholder="VD: Gemini chính, Ollama trong nhà" required value={draft.name} />
          {problem("name")}
        </label>

        {!meta.fixedUrl ? (
          <label className="full-field">Địa chỉ (URL) <strong>*</strong>
            <input autoCapitalize="none" inputMode="url" onBlur={() => inspect(false)} onChange={(event) => { update({ baseUrl: event.target.value }); setScope(null); setModels(null); }} placeholder={meta.urlPlaceholder} required spellCheck={false} value={draft.baseUrl} />
            {problem("baseUrl")}
            <span className="ai-scope-note" role="status">
              {scope === "INTERNAL" ? <><ScopeBadge scope="INTERNAL" /> Chỉ dùng được khi website chạy cùng máy hoặc cùng mạng với địa chỉ này.</> : null}
              {scope === "PUBLIC" ? <><ScopeBadge scope="PUBLIC" /> {draft.provider === "OLLAMA" && !draft.apiKey && !keyKept
                ? <span className="field-warning">Ollama không có mật khẩu sẵn: ai biết địa chỉ này cũng dùng được máy của bạn. Nên đặt sau một lớp kiểm tra khóa.</span>
                : "Địa chỉ trên Internet."}</> : null}
            </span>
          </label>
        ) : null}

        <label className="full-field">{meta.keyRequired ? <>Khóa API <strong>*</strong></> : "Khóa API (nếu có)"}
          <input autoComplete="new-password" onChange={(event) => update({ apiKey: event.target.value, removeKey: false })} placeholder={keyKept ? "Đã có khóa, không hiển thị" : ""} spellCheck={false} type="password" value={draft.apiKey} />
          <small className="text-muted-foreground">{saved?.key.saved ? "Để trống để giữ khóa đang dùng. Nhập khóa mới thì khóa cũ bị thay ngay." : "Khóa được mã hóa trước khi lưu."}</small>
          {problem("apiKey")}
        </label>
        {saved?.key.saved && !meta.keyRequired && !draft.apiKey ? (
          <label className="checkbox-field full-field"><input checked={draft.removeKey} onChange={(event) => update({ removeKey: event.target.checked })} type="checkbox" /> Xóa khóa đang lưu</label>
        ) : null}

        <label className="full-field">Model <strong>*</strong>
          <input autoCapitalize="none" autoComplete="off" list="ai-models" maxLength={200} onChange={(event) => update({ model: event.target.value })} required spellCheck={false} value={draft.model} />
          <small className="text-muted-foreground">Bấm “Tải danh sách” để chọn, hoặc tự nhập đúng tên. Model cần đọc được ảnh.</small>
          {problem("model")}
        </label>
        <datalist id="ai-models">{suggestions.map((model) => <option key={model} value={model} />)}</datalist>
        <div className="full-field ai-model-tools">
          <button className="secondary-button" disabled={busy !== null} onClick={() => inspect(true)} type="button"><RefreshCw aria-hidden="true" className={busy === "models" ? "size-4 animate-spin" : "size-4"} /> {busy === "models" ? "Đang tải…" : "Tải danh sách"}</button>
          {models && models.length > 0 ? (
            <select aria-label="Chọn model trong danh sách" onChange={(event) => update({ model: event.target.value })} value={models.includes(draft.model) ? draft.model : ""}>
              <option disabled value="">Chọn trong {models.length} model…</option>
              {models.map((model) => <option key={model} value={model}>{model}</option>)}
            </select>
          ) : null}
          {models?.length === 0 ? <span className="field-warning">{draft.provider === "OLLAMA" ? "Máy này chưa có model nào. Chạy “ollama pull <tên model>” trước." : "Không có model nào dùng được với khóa này."}</span> : null}
        </div>

        <label className="checkbox-field full-field"><input checked={draft.enabled} onChange={(event) => update({ enabled: event.target.checked })} type="checkbox" /> Cho phép dùng <small className="text-muted-foreground">(tắt để tạm ngừng mà không mất khóa)</small></label>
      </div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="form-actions">
        <button className="secondary-button" onClick={onCancel} type="button">Hủy</button>
        <button className="primary-button" disabled={busy !== null} type="submit">{busy === "save" ? "Đang lưu…" : "Lưu kết nối"}</button>
      </div>
    </form>
  );
}

export function AiConnectionsAdmin({ initialConnections, hasEncryptionKey }: { initialConnections: AiConnectionView[]; hasEncryptionKey: boolean }) {
  const [connections, setConnections] = useState(initialConnections);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [testing, setTesting] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const put = (connection: AiConnectionView) => setConnections((current) => current.some((item) => item.id === connection.id)
    ? current.map((item) => item.id === connection.id ? connection : item)
    : [...current, connection]);

  function open(connection?: AiConnectionView) {
    setMessage("");
    setEditing(connection
      ? { id: connection.id, name: connection.name, provider: connection.provider, baseUrl: connection.baseUrl ?? "", model: connection.model, apiKey: "", removeKey: false, enabled: connection.enabled }
      : { id: null, name: "", provider: "CLAUDE", baseUrl: "", model: "", apiKey: "", removeKey: false, enabled: true });
  }

  async function test(id: string) {
    setTesting(id);
    setMessage("");
    const result = await sendJson<AiConnectionView>(`/api/v1/admin/ai/connections/${id}/check`, "POST");
    setTesting(null);
    if (result.ok && result.data) put(result.data); else setMessage(result.message);
  }

  async function remove(connection: AiConnectionView) {
    if (!window.confirm(`Xóa kết nối “${connection.name}”? Khóa đã lưu cũng bị xóa và không lấy lại được. Tác vụ AI đang dùng kết nối này sẽ mất kết nối đó.`)) return;
    const result = await sendJson(`/api/v1/admin/ai/connections/${connection.id}`, "DELETE");
    if (result.ok) setConnections((current) => current.filter((item) => item.id !== connection.id)); else setMessage(result.message);
  }

  return (
    <div className="space-y-6">
      {!hasEncryptionKey ? (
        <p className="field-warning" role="alert">Máy chủ chưa có biến <code>AI_ENCRYPTION_KEY</code> (tối thiểu 32 ký tự) trong .env nên chưa lưu được khóa API. Thêm biến này rồi khởi động lại website.</p>
      ) : null}
      {message ? <p className="form-error" role="alert">{message}</p> : null}

      {editing ? (
        <ConnectionForm initial={editing} key={editing.id ?? "new"} onCancel={() => setEditing(null)} onSaved={(connection) => { put(connection); setEditing(null); }} saved={connections.find((item) => item.id === editing.id) ?? null} />
      ) : (
        <section className="records-panel">
          <div className="records-toolbar">
            <strong>{connections.length} kết nối</strong>
            <button className="text-button" onClick={() => open()} type="button"><Plus aria-hidden="true" className="inline size-4" /> Thêm kết nối</button>
          </div>
          {connections.length === 0 ? (
            <p className="document-empty">Chưa có kết nối nào. Bấm “Thêm kết nối” để bắt đầu.</p>
          ) : connections.map((item) => (
            <div className="ai-connection-row" key={item.id}>
              <div className="ai-connection-head">
                <div className="min-w-0">
                  <p className="ai-connection-name"><strong>{item.name}</strong>{!AI_PROVIDERS[item.provider].fixedUrl ? <ScopeBadge scope={item.networkScope} /> : null}{!item.enabled ? <span className="status warning">Đang tắt</span> : null}</p>
                  <p className="ai-connection-meta">{AI_PROVIDERS[item.provider].label} · {item.model}{item.baseUrl ? ` · ${item.baseUrl}` : ""}</p>
                  <p className="ai-connection-meta">{!item.key.saved ? "Không dùng khóa" : item.key.readable ? `Đã có khóa${item.key.updatedAt ? `, cập nhật ${formatWhen(item.key.updatedAt)}` : ""}` : <span className="ai-text-danger">Không giải mã được khóa đã lưu, hãy nhập khóa mới.</span>}</p>
                </div>
                <div className="ai-row-actions">
                  <button className="secondary-button" disabled={testing !== null} onClick={() => test(item.id)} type="button"><Zap aria-hidden="true" className="size-4" /> {testing === item.id ? "Đang kiểm tra…" : "Kiểm tra"}</button>
                  <button className="secondary-button" disabled={testing !== null} onClick={() => open(item)} type="button">Sửa</button>
                  <button aria-label={`Xóa ${item.name}`} className="secondary-button ai-danger-button" disabled={testing !== null} onClick={() => remove(item)} type="button"><Trash2 aria-hidden="true" className="size-4" /></button>
                </div>
              </div>
              <div role="status">
                {item.lastTest ? (
                  <p className={item.lastTest.ok ? "ai-test-result ok" : "ai-test-result fail"}>
                    {item.lastTest.ok ? <CircleCheck aria-hidden="true" className="size-4 shrink-0" /> : <CircleAlert aria-hidden="true" className="size-4 shrink-0" />}
                    <span>{item.lastTest.message} <span className="opacity-70">({formatWhen(item.lastTest.at)})</span></span>
                  </p>
                ) : null}
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
