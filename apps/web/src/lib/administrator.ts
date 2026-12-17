import "server-only";

import { isAdministratorAccount } from "@/lib/administrator-policy";

export function isAdministrator(user: { email: string; emailVerified: boolean }) {
  return isAdministratorAccount(user, process.env.ADMIN_EMAILS);
}
