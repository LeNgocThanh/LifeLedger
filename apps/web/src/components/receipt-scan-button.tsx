"use client";

import type { ReceiptScan, ReceiptScanStatus } from "@qlts/domain";
import { Camera, ImagePlus, X } from "lucide-react";
import { type ChangeEvent, useEffect, useRef, useState } from "react";

import { prepareReceiptImage } from "@/lib/receipt-image";

export type ReceiptCapture = { image: Blob; scan: ReceiptScan | null; connectionName: string };

/**
 * Chụp hoặc chọn ảnh hóa đơn. Nếu Administrator đã bật AI thì gửi ảnh để đọc; nếu chưa thì chỉ giữ ảnh để đính kèm.
 * Kết quả chỉ dùng để điền sẵn form, người dùng vẫn phải xem lại và bấm Lưu.
 */
export function ReceiptScanButton({ status, keepImage, onKeepImageChange, onCaptured, onCleared }: {
  status: ReceiptScanStatus | null;
  keepImage: boolean;
  onKeepImageChange: (keep: boolean) => void;
  onCaptured: (capture: ReceiptCapture) => void;
  onCleared: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const [remaining, setRemaining] = useState(status?.remainingToday ?? 0);
  const aiReady = Boolean(status?.enabled) && remaining > 0;

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setProblem("");
    setMessage("");
    setBusy(true);
    try {
      const image = await prepareReceiptImage(file);
      setPreview(URL.createObjectURL(image));
      if (!aiReady) {
        onCaptured({ image, scan: null, connectionName: "" });
        setMessage(status?.enabled ? "Đã hết lượt đọc hóa đơn hôm nay. Ảnh vẫn được đính kèm, hãy nhập tay." : "Ảnh sẽ được đính kèm vào khoản chi.");
        return;
      }
      setMessage("Đang đọc hóa đơn…");
      const form = new FormData();
      form.append("image", image, "hoa-don.jpg");
      const response = await fetch("/api/v1/ai/receipt-scan", { method: "POST", body: form });
      const result = await response.json().catch(() => ({}));
      if (typeof result.remainingToday === "number") setRemaining(result.remainingToday);
      if (!response.ok) {
        if (response.status === 429) setRemaining(0);
        onCaptured({ image, scan: null, connectionName: "" });
        setMessage("");
        setProblem(result.message ?? "Chưa đọc được hóa đơn. Bạn vẫn có thể nhập tay.");
        return;
      }
      const scan = result.data as ReceiptScan;
      onCaptured({ image, scan, connectionName: result.connectionName ?? "" });
      if (!scan.readable) {
        setMessage("");
        setProblem("Không đọc được số tiền từ ảnh này. Hãy chụp thẳng, đủ sáng, hoặc nhập tay.");
        return;
      }
      setMessage(["Đã điền từ hóa đơn. Hãy kiểm tra lại số tiền và nhóm chi trước khi lưu.", scan.note].filter(Boolean).join(" "));
    } catch (error) {
      setMessage("");
      setProblem(error instanceof Error ? error.message : "Không xử lý được ảnh.");
    } finally {
      setBusy(false);
    }
  }

  function clear() {
    setPreview(null);
    setMessage("");
    setProblem("");
    onCleared();
  }

  return (
    <div className="receipt-scan">
      <input accept="image/*" capture="environment" hidden onChange={handleFile} ref={inputRef} type="file" />
      {preview ? (
        <div className="receipt-scan-result">
          {/* eslint-disable-next-line @next/next/no-img-element -- ảnh cục bộ từ máy người dùng */}
          <img alt="Ảnh hóa đơn đã chọn" className="receipt-thumb" src={preview} />
          <label className="receipt-keep"><input checked={keepImage} onChange={(event) => onKeepImageChange(event.target.checked)} type="checkbox" /> Lưu ảnh vào khoản chi</label>
          <button aria-label="Bỏ ảnh" className="text-button" disabled={busy} onClick={clear} type="button"><X aria-hidden="true" className="inline size-4" /> Bỏ ảnh</button>
        </div>
      ) : null}
      <button className="secondary-button" disabled={busy} onClick={() => inputRef.current?.click()} type="button">
        {aiReady ? <Camera aria-hidden="true" className="size-4" /> : <ImagePlus aria-hidden="true" className="size-4" />}
        {busy ? "Đang xử lý…" : preview ? "Chụp ảnh khác" : aiReady ? "Chụp hóa đơn để tự điền" : "Đính kèm ảnh hóa đơn"}
      </button>
      {status?.enabled ? <small>Còn {remaining} lượt đọc bằng AI hôm nay.</small> : null}
      {message ? <p className="w-full text-sm" role="status">{message}</p> : null}
      {problem ? <p className="form-error w-full" role="alert">{problem}</p> : null}
    </div>
  );
}
