"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function signOut() {
    setIsSigningOut(true);
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      aria-label="Đăng xuất"
      className="sign-out-button"
      disabled={isSigningOut}
      onClick={signOut}
      title="Đăng xuất"
      type="button"
    >
      <LogOut aria-hidden="true" className="size-4" />
    </button>
  );
}
