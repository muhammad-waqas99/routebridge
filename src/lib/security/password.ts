import bcrypt from 'bcryptjs'

const BCRYPT_COST = 10
const BCRYPT_PATTERN = /^\$2[aby]\$\d{2}\$/

export function isPasswordHash(value: unknown): value is string {
  return typeof value === 'string' && BCRYPT_PATTERN.test(value)
}

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_COST)
}

export async function verifyPassword(plainPassword: string, storedHash: unknown): Promise<boolean> {
  if (!plainPassword || !isPasswordHash(storedHash)) {
    return false
  }
  return bcrypt.compare(plainPassword, storedHash)
}
