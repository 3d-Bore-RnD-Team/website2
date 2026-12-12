export interface NormalizedPhone {
  readonly phoneE164: string;
  readonly phoneLast4: string;
}

export const normalizePhone = (input: string): NormalizedPhone | null => {
  const compact = input.replace(/[\s()-]/g, "");
  let digits: string;
  if (compact.startsWith("+")) digits = compact.slice(1);
  else if (compact.startsWith("08")) digits = `62${compact.slice(1)}`;
  else if (compact.startsWith("62")) digits = compact;
  else return null;
  if (!/^[1-9]\d{9,14}$/.test(digits)) return null;
  return { phoneE164: `+${digits}`, phoneLast4: digits.slice(-4) };
};
