"use client";

import { FileText, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ChangeEvent, useRef, useState } from "react";

import type { ExpenseDocumentView } from "@/lib/expense-documents";
import { attachExpenseImage, prepareReceiptImage } from "@/lib/receipt-image";

/** Ảnh hóa đơn đính kèm khoản chi: xem, thêm, xóa. */
export function ExpenseDocuments({ expenseId, documents, canEdit }: { expenseId: string; documents: ExpenseDocumentView[]; canEdit: boolean }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function add(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const upload = file.type === "application/pdf" ? file : await prepareReceiptImage(file);
      const problem = await attachExpenseImage(expenseId, upload);
      if (problem) setError(problem); else router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không xử lý được tệp.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(document: ExpenseDocumentView) {
    if (!window.confirm("Xóa ảnh này khỏi khoản chi?")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/expenses/${expenseId}/documents/${document.id}`, { method: "DELETE" });
      if (response.ok) router.refresh();
      else setError((await response.json().catch(() => ({}))).message ?? "Không xóa được ảnh.");
    } catch {
      setError("Không kết nối được máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="form-section">
      <div className="form-section-heading"><span>04</span><div><h2>Ảnh hóa đơn</h2><p>Ảnh được lưu riêng tư, chỉ thành viên không gian xem được.</p></div></div>
      {documents.length === 0 ? <p className="document-empty">Chưa có ảnh nào.</p> : (
        <div className="expense-documents">
          {documents.map((document) => (
            <div className="expense-document" key={document.id}>
              {document.url ? (
                <a href={document.url} rel="noreferrer" target="_blank">
                  {document.mimeType.startsWith("image/")
                    // eslint-disable-next-line @next/next/no-img-element -- đường dẫn ký tạm thời của Cloudinary
                    ? <img alt={`${document.documentType} ${document.fileName}`} src={document.url} />
                    : <span className="inline-flex items-center gap-1"><FileText aria-hidden="true" className="size-4" /> {document.fileName}</span>}
                </a>
              ) : <span>{document.fileName}</span>}
              <span className="text-muted-foreground">{document.documentType}</span>
              {canEdit ? <button className="text-button" disabled={busy} onClick={() => remove(document)} type="button"><Trash2 aria-hidden="true" className="inline size-4" /> Xóa</button> : null}
            </div>
          ))}
        </div>
      )}
      {canEdit ? (
        <div className="form-actions">
          <input accept="image/jpeg,image/png,image/webp,application/pdf" hidden onChange={add} ref={inputRef} type="file" />
          <button className="secondary-button" disabled={busy} onClick={() => inputRef.current?.click()} type="button">{busy ? "Đang xử lý…" : "Thêm ảnh"}</button>
        </div>
      ) : null}
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </section>
  );
}
