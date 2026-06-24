import { parsePhoneNumber, isValidPhoneNumber } from 'libphonenumber-js';

export function formatPhone(phone: string, defaultCountry = 'VN'): string | null {
  try {
    const parsed = parsePhoneNumber(phone, defaultCountry as never);
    return parsed.formatInternational();
  } catch {
    return null;
  }
}

export function isValidPhone(phone: string, defaultCountry = 'VN'): boolean {
  try {
    return isValidPhoneNumber(phone, defaultCountry as never);
  } catch {
    return false;
  }
}
