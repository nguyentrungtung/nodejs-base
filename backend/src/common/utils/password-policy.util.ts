export interface PasswordPolicy {
  minLength: number;
  requireUpper: boolean;
  requireNumber: boolean;
  requireSpecial: boolean;
}

/**
 * Validates a plaintext password against the given policy.
 * Returns an array of violation keys (empty = valid).
 * Possible keys: 'minLength', 'uppercase', 'number', 'special'
 */
export function validatePassword(plain: string, policy: PasswordPolicy): string[] {
  const violations: string[] = [];
  if (plain.length < policy.minLength) violations.push('minLength');
  if (policy.requireUpper && !/[A-Z]/.test(plain)) violations.push('uppercase');
  if (policy.requireNumber && !/[0-9]/.test(plain)) violations.push('number');
  if (policy.requireSpecial && !/[^A-Za-z0-9]/.test(plain)) violations.push('special');
  return violations;
}
