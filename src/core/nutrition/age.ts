export interface CatAgeInfo {
  years: number;
  months: number;
  days: number;
  totalDays: number;
  exactMonths: number;
  exactYears: number;
  formatted: string;
  shortFormatted: string;
}

export function parseDateISO(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

/**
 * 精确计算猫咪从出生日期到指定日期的年龄（岁/月/天及总天数、精确月龄）
 */
export function calculateCatAge(
  birthdayISO: string,
  referenceDateISO: string = getTodayISO()
): CatAgeInfo {
  const birth = parseDateISO(birthdayISO);
  const ref = parseDateISO(referenceDateISO);

  if (ref.getTime() < birth.getTime()) {
    return {
      years: 0,
      months: 0,
      days: 0,
      totalDays: 0,
      exactMonths: 0,
      exactYears: 0,
      formatted: '未出生',
      shortFormatted: '0天',
    };
  }

  const msPerDay = 24 * 60 * 60 * 1000;
  const totalDays = Math.round(
    (Date.UTC(ref.getFullYear(), ref.getMonth(), ref.getDate()) -
      Date.UTC(birth.getFullYear(), birth.getMonth(), birth.getDate())) /
      msPerDay
  );

  let years = ref.getFullYear() - birth.getFullYear();
  let months = ref.getMonth() - birth.getMonth();
  let days = ref.getDate() - birth.getDate();

  if (days < 0) {
    months -= 1;
    // 上一个月总天数
    const prevMonthLastDay = new Date(
      ref.getFullYear(),
      ref.getMonth(),
      0
    ).getDate();
    days += prevMonthLastDay;
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const exactMonths = totalDays / 30.4375;
  const exactYears = totalDays / 365.25;

  let formatted = '';
  let shortFormatted = '';

  if (years > 0) {
    formatted =
      months > 0
        ? days > 0
          ? `${years}岁${months}个月${days}天`
          : `${years}岁${months}个月`
        : days > 0
          ? `${years}岁零${days}天`
          : `${years}岁`;
    shortFormatted = months > 0 ? `${years}岁${months}月` : `${years}岁`;
  } else if (months > 0) {
    formatted = days > 0 ? `${months}个月${days}天` : `${months}个月`;
    shortFormatted = `${months}.${Math.floor((days / 30) * 10)}月`;
  } else {
    formatted = `${days}天`;
    shortFormatted = `${days}天`;
  }

  return {
    years,
    months,
    days,
    totalDays,
    exactMonths,
    exactYears,
    formatted,
    shortFormatted,
  };
}
