"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";

function useTrashRequest() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [isPending, setIsPending] = useState(false);

  async function run(url: string, method: "POST" | "DELETE", options: { confirmation?: string; redirectTo?: string } = {}) {
    if (options.confirmation && !window.confirm(options.confirmation)) return;
    setError("");
    setIsPending(true);
    try {
      const response = await fetch(url, { method });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        setError(result?.message ?? "Không thể thực hiện thao tác.");
        return;
      }
      if (options.redirectTo) router.push(options.redirectTo);
      router.refresh();
    } catch {
      setError("Không kết nối được máy chủ.");
    } finally {
      setIsPending(false);
    }
  }

  return { error, isPending, run };
}

/** `url` là địa chỉ API của khoản chi hoặc tài sản cần đưa vào thùng rác. */
export function MoveToTrashButton({ url, confirmation, redirectTo, className }: { url: string; confirmation: string; redirectTo?: string; className?: string }) {
  const { error, isPending, run } = useTrashRequest();

  return (
    <div className={className}>
      <Button className="w-full" isDisabled={isPending} onPress={() => run(url, "DELETE", { confirmation, redirectTo })} variant="outline">
        <Trash2 />
        Đưa vào thùng rác
      </Button>
      {error ? <small className="form-error" role="alert">{error}</small> : null}
    </div>
  );
}

export function TrashItemActions({ url, permanentConfirmation }: { url: string; permanentConfirmation: string }) {
  const { error, isPending, run } = useTrashRequest();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button isDisabled={isPending} onPress={() => run(`${url}/restore`, "POST")} variant="outline">Khôi phục</Button>
      <Button isDisabled={isPending} onPress={() => run(`${url}/permanent`, "DELETE", { confirmation: permanentConfirmation })} variant="destructive">Xóa vĩnh viễn</Button>
      {error ? <small className="form-error" role="alert">{error}</small> : null}
    </div>
  );
}
