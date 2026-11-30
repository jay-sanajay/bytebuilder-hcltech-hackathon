// Masking helpers used by customer-facing responses and logs. Never log full ID numbers.

/** 'SYN-4821-7730' -> 'SYN-****-7730'. Anything else keeps only its last 4 characters. */
export function maskIdNumber(value) {
  if (value == null) return null;
  const s = String(value);
  const m = /^SYN-\d{4}-(\d{4})$/.exec(s);
  if (m) return `SYN-****-${m[1]}`;
  return s.length <= 4 ? '****' : `${'*'.repeat(s.length - 4)}${s.slice(-4)}`;
}

/** '9876500001' -> '******0001' */
export function maskMobile(value) {
  if (value == null) return null;
  const s = String(value);
  return s.length <= 4 ? '****' : `${'*'.repeat(s.length - 4)}${s.slice(-4)}`;
}

/** 'priya.demo@example.com' -> 'p*********@example.com' */
export function maskEmail(value) {
  if (value == null) return null;
  const [user, domain] = String(value).split('@');
  if (!domain) return '****';
  return `${user.slice(0, 1)}${'*'.repeat(Math.max(user.length - 1, 1))}@${domain}`;
}
