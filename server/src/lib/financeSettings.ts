import { prisma } from './prisma';

const settingsId = '000000000000000000000001';
const disabled = { mode: 'NONE', value: 0 };

export async function getCardFee() {
  const settings = await prisma.financeSettings.findUnique({ where: { id: settingsId } });
  return settings ? { mode: settings.cardFeeMode, value: settings.cardFeeValue } : disabled;
}

export async function setCardFee(mode: string, value: number) {
  const data = { cardFeeMode: mode, cardFeeValue: mode === 'NONE' ? 0 : value };
  await prisma.financeSettings.upsert({ where: { id: settingsId }, create: { id: settingsId, ...data }, update: data });
  return { mode, value: data.cardFeeValue };
}

export function isCardPayment(method: unknown) {
  return method === 'CARTAO_CREDITO' || method === 'CARTAO_DEBITO';
}

export function calculateCardFee(subtotalCents: number, fee: Awaited<ReturnType<typeof getCardFee>>) {
  if (fee.mode === 'FIXED') return fee.value;
  if (fee.mode === 'PERCENT') return Math.round(subtotalCents * fee.value / 10_000);
  return 0;
}
