// Domínio de e-mail permitido para login (Google). Forks trocam via env ALLOWED_EMAIL_DOMAIN.
export const DEFAULT_ALLOWED_EMAIL_DOMAIN = "polijunior.com.br";

export function getAllowedEmailDomain(): string {
  return (process.env.ALLOWED_EMAIL_DOMAIN || DEFAULT_ALLOWED_EMAIL_DOMAIN).trim().toLowerCase();
}

export function isAllowedEmail(email: string | null | undefined, domain = getAllowedEmailDomain()): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const at = normalized.lastIndexOf("@");
  if (at <= 0) return false;
  return normalized.slice(at + 1) === domain;
}
