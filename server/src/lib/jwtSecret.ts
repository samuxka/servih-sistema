export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32 || secret === 'servih-super-secret-jwt-key-2026') {
    throw new Error('Configure JWT_SECRET com pelo menos 32 caracteres aleatórios.');
  }
  return secret;
}
