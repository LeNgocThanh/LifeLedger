type AdministratorCandidate = { email: string; emailVerified: boolean };

/**
 * Ai cũng có thể đăng ký bằng một email bất kỳ, nên có tên trong `ADMIN_EMAILS` là chưa đủ.
 * Tài khoản còn phải được người giữ máy chủ xác nhận bằng `pnpm admin:verify`.
 */
export function isAdministratorAccount(user: AdministratorCandidate, configuredEmails: string | undefined) {
  if (user.emailVerified !== true) return false;

  return (configuredEmails ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
    .includes(user.email.trim().toLowerCase());
}
