import { nanoid, customAlphabet } from 'nanoid';

const numericAlphabet = customAlphabet('0123456789', 6);
const alphanumericAlphabet = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 8);

export function generateId(size = 21): string {
  return nanoid(size);
}

export function generateNumericCode(length = 6): string {
  return numericAlphabet(length);
}

export function generateAlphanumericCode(length = 8): string {
  return alphanumericAlphabet(length);
}

export function generateToken(length = 32): string {
  return nanoid(length);
}
