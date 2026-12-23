export const KJ_PER_KCAL = 4.184;

export type MeInputUnit = 'kj_per_100g' | 'kcal_per_kg' | 'kcal_per_100g';

export function kcalToKj(kcal: number): number {
  return kcal * KJ_PER_KCAL;
}

export function kjToKcal(kj: number): number {
  return kj / KJ_PER_KCAL;
}

export function toKjPer100g(value: number, unit: MeInputUnit): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  switch (unit) {
    case 'kj_per_100g':
      return value;
    case 'kcal_per_kg':
      return (value * KJ_PER_KCAL) / 10;
    case 'kcal_per_100g':
      return value * KJ_PER_KCAL;
  }
}

export function fromKjPer100g(kjPer100g: number, unit: MeInputUnit): number {
  if (!Number.isFinite(kjPer100g) || kjPer100g < 0) return 0;
  switch (unit) {
    case 'kj_per_100g':
      return kjPer100g;
    case 'kcal_per_kg':
      return (kjPer100g / KJ_PER_KCAL) * 10;
    case 'kcal_per_100g':
      return kjPer100g / KJ_PER_KCAL;
  }
}

export interface GuaranteedAnalysisInput {
  proteinPct: number;
  fatPct: number;
  fiberPct: number;
  moisturePct: number;
  ashPct: number;
}

export interface MeEstimationResult {
  nfePct: number;
  dryMatterPct: number;
  modifiedAtwaterKjPer100g: number;
  modifiedAtwaterKcalPerKg: number;
  nrc2006KjPer100g: number;
  nrc2006KcalPerKg: number;
  warning?: string;
}

/**
 * 当猫粮包装未标注代谢能时，根据营养成分保证值估算 ME：
 * 1. AAFCO 改良阿特沃特法：ME(kcal/100g) = 3.5*CP + 8.5*Fat + 3.5*NFE
 * 2. NRC 2006 猫专用公式（考虑粗纤维对消化率的影响及猫咪高尿氮损耗）：
 *    GE(kcal/100g) = 5.7*CP + 9.4*Fat + 4.1*(NFE + CF)
 *    Digestibility(%) = 87.9 - 0.88 * CF_DM
 *    DE = GE * Digestibility / 100
 *    ME(kcal/100g) = DE - 0.77 * CP
 */
export function estimateFoodMe(
  input: GuaranteedAnalysisInput
): MeEstimationResult {
  const { proteinPct, fatPct, fiberPct, moisturePct, ashPct } = input;
  const rawNfe = 100 - (proteinPct + fatPct + fiberPct + moisturePct + ashPct);
  const nfePct = Math.max(0, rawNfe);
  const dryMatterPct = Math.max(1, 100 - moisturePct);

  const warning =
    rawNfe < -1
      ? '各项营养成分之和超过 100%，碳水(NFE)已按 0% 处理，请核对包装数值。'
      : undefined;

  // 1. Modified Atwater (kcal / 100g)
  const atwaterKcal100g = 3.5 * proteinPct + 8.5 * fatPct + 3.5 * nfePct;
  const modifiedAtwaterKcalPerKg = Math.max(0, atwaterKcal100g * 10);
  const modifiedAtwaterKjPer100g = Math.max(0, kcalToKj(atwaterKcal100g));

  // 2. NRC 2006 Cat Equation (kcal / 100g as-fed)
  const cfDmPct = (fiberPct / dryMatterPct) * 100;
  const geKcal100g =
    5.7 * proteinPct + 9.4 * fatPct + 4.1 * (nfePct + fiberPct);
  const digestibilityPct = Math.max(
    45,
    Math.min(98, 87.9 - 0.88 * cfDmPct)
  );
  const deKcal100g = (geKcal100g * digestibilityPct) / 100;
  const nrcKcal100g = Math.max(0, deKcal100g - 0.77 * proteinPct);
  const nrc2006KcalPerKg = nrcKcal100g * 10;
  const nrc2006KjPer100g = kcalToKj(nrcKcal100g);

  return {
    nfePct: round1(nfePct),
    dryMatterPct: round1(dryMatterPct),
    modifiedAtwaterKjPer100g: round1(modifiedAtwaterKjPer100g),
    modifiedAtwaterKcalPerKg: Math.round(modifiedAtwaterKcalPerKg),
    nrc2006KjPer100g: round1(nrc2006KjPer100g),
    nrc2006KcalPerKg: Math.round(nrc2006KcalPerKg),
    warning,
  };
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
