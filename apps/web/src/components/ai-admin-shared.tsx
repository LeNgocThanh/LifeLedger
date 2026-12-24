"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Gửi JSON tới API quản trị AI và luôn trả về { ok, data } thay vì ném lỗi. */
export async function sendJson<T>(url: string, method: string, body?: unknown): Promise<{ ok: boolean; data: T | null; message: string; fields: Record<string, string[]> }> {
  try {
    const response = await fetch(url, { method, headers: body === undefined ? undefined : { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const result = await response.json().catch(() => ({}));
    return { ok: response.ok, data: result.data ?? null, message: result.message ?? (response.ok ? "" : "Có lỗi xảy ra, hãy thử lại."), fields: result.fields ?? {} };
  } catch {
    return { ok: false, data: null, message: "Không kết nối được máy chủ. Hãy thử lại.", fields: {} };
  }
}

export const formatWhen = (value: string) => new Date(value).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });

const tabs = [
  { href: "/admin/ai", label: "Kết nối AI" },
  { href: "/admin/ai/tasks", label: "Tác vụ AI" },
];

export function AiAdminTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Cấu hình AI" className="choice-chips">
      {tabs.map((tab) => (
        <Link aria-current={pathname === tab.href ? "page" : undefined} className="choice-chip ai-tab" href={tab.href} key={tab.href}>{tab.label}</Link>
      ))}
    </nav>
  );
}
