"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function InvitationAccept({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function accept() {
    setBusy(true);
    setError("");
    const response = await fetch(`/api/v1/invitations/${token}/accept`, { method: "POST" });
    const result = await response.json();
    if (!response.ok) {
      setError(result.message ?? "Không thể chấp nhận lời mời.");
      setBusy(false);
      return;
    }
    router.push("/");
    router.refresh();
  }
  return <div className="mx-auto max-w-md rounded-xl border bg-card p-6 text-center"><h1 className="text-2xl font-semibold">Lời mời vào không gian</h1><p className="text-muted-foreground mt-2 text-sm">Đăng nhập bằng đúng email nhận lời mời, sau đó xác nhận tham gia.</p>{error ? <p className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}<button className="mt-5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" disabled={busy} onClick={() => void accept()} type="button">{busy ? "Đang tham gia..." : "Chấp nhận lời mời"}</button></div>;
}
