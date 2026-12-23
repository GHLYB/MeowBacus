import { describe, expect, it } from 'vitest';
import type { CatProfile, FeedingPlan, FoodItem } from '../../types/models';
import { calculateCatAge } from './age';
import {
  calculateAutoFeederPlan,
  calculateDailyFeeding,
  calculateRerKcal,
  estimateIdealWeightFromBcs,
  evaluateWeightTrendWarnings,
  generateFoodTransitionPlan,
} from './engine';
import { estimateFoodMe, fromKjPer100g, toKjPer100g } from './units';

const sampleFood: FoodItem = {
  id: 'food-sample',
  brand: 'SampleBrand',
  name: 'Standard Dry Food',
  category: 'dry',
  meKjPer100g: 1650,
  isMeEstimated: false,
  isActive: true,
  notes: '',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const baseOptions = {
  largeLateMaturingBreed: false,
  enableBcsManagement: false,
  enableSeniorDigestibilityBoost: false,
  enableReproductiveMode: false,
  enablePersonalFactor: false,
  useSmoothKittenCurve: true,
};

const basePlan: FeedingPlan = {
  id: 'plan-1',
  catId: 'cat-1',
  mode: 'pure_dry',
  primaryFoodId: sampleFood.id,
  secondaryFixedGrams: 0,
  dualFoodSecondaryRatioPct: 0,
  enableTreatDeduction: false,
  treatCaloriePct: 0,
  enableAutoFeeder: true,
  feederPortionGrams: 10,
  mealsPerDay: 3,
  updatedAt: '2026-01-01T00:00:00Z',
};

describe('age calculation', () => {
  it('computes exact age in years, months, and days', () => {
    const adult = calculateCatAge('2024-06-15', '2026-08-20');
    expect(adult.years).toBe(2);
    expect(adult.months).toBe(2);
    expect(adult.days).toBe(5);
    expect(adult.formatted).toBe('2岁2个月5天');

    const kitten = calculateCatAge('2026-04-10', '2026-07-24');
    expect(kitten.years).toBe(0);
    expect(kitten.months).toBe(3);
    expect(kitten.days).toBe(14);
  });
});

describe('unit conversions & ME estimator', () => {
  it('converts kJ/100g <-> kcal/kg accurately', () => {
    const kcalKg = fromKjPer100g(1650, 'kcal_per_kg');
    expect(kcalKg).toBeCloseTo(3943.6, 0);
    expect(toKjPer100g(kcalKg, 'kcal_per_kg')).toBeCloseTo(1650, 1);
  });

  it('estimates ME from guaranteed analysis', () => {
    const res = estimateFoodMe({
      proteinPct: 40,
      fatPct: 18,
      fiberPct: 3,
      moisturePct: 10,
      ashPct: 8,
    });
    expect(res.nfePct).toBe(21);
    expect(res.modifiedAtwaterKjPer100g).toBeGreaterThan(1400);
    expect(res.nrc2006KjPer100g).toBeGreaterThan(1400);
  });
});

describe('nutrition engine - core cases', () => {
  it('calculates RER accurately using 70 * BW^0.75', () => {
    expect(calculateRerKcal(4.0)).toBeCloseTo(197.99, 1);
    expect(calculateRerKcal(2.0)).toBeCloseTo(117.73, 1);
  });

  it('calculates standard 4.0kg adult neutered indoor cat accurately', () => {
    const cat: CatProfile = {
      id: 'cat-adult',
      name: 'Mochi',
      breed: 'Domestic Shorthair',
      avatarColor: '#D97736',
      gender: 'male',
      birthday: '2024-01-01',
      isNeutered: true,
      activityLevel: 'normal',
      goal: 'maintain',
      bcsScore: 5,
      personalFactor: 1.0,
      formulaSystem: 'wsava',
      options: baseOptions,
      notes: '',
      createdAt: '',
      updatedAt: '',
    };

    const res = calculateDailyFeeding({
      cat,
      currentWeightKg: 4.0,
      primaryFood: sampleFood,
      plan: basePlan,
      dateISO: '2026-06-01',
    });

    expect(res.factorK).toBe(1.2);
    expect(res.derKcal).toBeCloseTo(237.6, 0);
    expect(res.derKj).toBeCloseTo(994.1, 0);
    // 994.1 / 1650 * 100 = 60.2 g
    expect(res.primaryFoodGrams).toBeCloseTo(60.2, 0);
    expect(res.feederPlan?.recommendedPortions).toBe(6);
    expect(res.feederPlan?.actualGrams).toBe(60);
  });

  it('applies smooth kitten curve for growing kittens', () => {
    const kittenNeutered: CatProfile = {
      id: 'cat-kit-n',
      name: 'Pudding',
      breed: 'Domestic Shorthair',
      avatarColor: '#2E7D5B',
      gender: 'female',
      birthday: '2026-01-01',
      isNeutered: true,
      activityLevel: 'normal',
      goal: 'auto',
      bcsScore: 5,
      idealWeightKg: 4.0,
      personalFactor: 1.0,
      formulaSystem: 'wsava',
      options: baseOptions,
      notes: '',
      createdAt: '',
      updatedAt: '',
    };
    const resMid = calculateDailyFeeding({
      cat: kittenNeutered,
      currentWeightKg: 3.0,
      primaryFood: sampleFood,
      plan: basePlan,
      dateISO: '2026-08-20', // ~7.6 months
    });
    expect(resMid.factorK).toBeGreaterThan(1.45);
    expect(resMid.factorK).toBeLessThan(1.7);

    const youngIntact: CatProfile = {
      ...kittenNeutered,
      id: 'cat-kit-early',
      birthday: '2026-05-20',
      isNeutered: false,
    };
    const resEarly = calculateDailyFeeding({
      cat: youngIntact,
      currentWeightKg: 1.5,
      primaryFood: sampleFood,
      plan: { ...basePlan, mealsPerDay: 4 },
      dateISO: '2026-08-20', // 3 months
    });
    expect(resEarly.factorK).toBe(2.5);
  });

  it('uses ideal weight for overweight cat when BCS management is enabled', () => {
    expect(estimateIdealWeightFromBcs(6.0, 7)).toBe(5.0);

    const obeseCat: CatProfile = {
      id: 'cat-obese',
      name: 'Garfield',
      breed: 'Tabby',
      avatarColor: '#EA580C',
      gender: 'male',
      birthday: '2022-01-01',
      isNeutered: true,
      activityLevel: 'low',
      goal: 'lose',
      bcsScore: 7,
      personalFactor: 1.0,
      formulaSystem: 'wsava',
      options: { ...baseOptions, enableBcsManagement: true },
      notes: '',
      createdAt: '',
      updatedAt: '',
    };

    const res = calculateDailyFeeding({
      cat: obeseCat,
      currentWeightKg: 6.0,
      primaryFood: sampleFood,
      plan: basePlan,
      dateISO: '2026-06-01',
    });
    expect(res.basisWeightKg).toBe(5.0);
    expect(res.factorK).toBe(0.8);
  });

  it('triggers hepatic lipidosis danger alert on rapid weight loss', () => {
    const alerts = evaluateWeightTrendWarnings([
      {
        id: 'r1',
        catId: 'c1',
        recordedDate: '2026-06-01',
        weightKg: 5.0,
        bcsScore: 7,
        ageDaysSnapshot: 1000,
        formulaSystemSnapshot: 'wsava',
        stageLabelSnapshot: '减重期',
        factorKSnapshot: 0.8,
        rerKjSnapshot: 800,
        derKjSnapshot: 640,
        primaryFoodNameSnapshot: 'Dry Food',
        primaryFoodMeKjSnapshot: 1650,
        recommendedPrimaryGrams: 40,
        recommendedSecondaryGrams: 0,
        recommendedTotalGrams: 40,
        notes: '',
        createdAt: '',
      },
      {
        id: 'r2',
        catId: 'c1',
        recordedDate: '2026-06-08',
        weightKg: 4.8,
        bcsScore: 7,
        ageDaysSnapshot: 1007,
        formulaSystemSnapshot: 'wsava',
        stageLabelSnapshot: '减重期',
        factorKSnapshot: 0.8,
        rerKjSnapshot: 800,
        derKjSnapshot: 640,
        primaryFoodNameSnapshot: 'Dry Food',
        primaryFoodMeKjSnapshot: 1650,
        recommendedPrimaryGrams: 40,
        recommendedSecondaryGrams: 0,
        recommendedTotalGrams: 40,
        notes: '',
        createdAt: '',
      },
    ]);
    expect(alerts.some((a) => a.level === 'danger')).toBe(true);
  });

  it('distributes feeder portions across meals and builds 7-day transition table', () => {
    const feeder = calculateAutoFeederPlan(64.5, 10, 4);
    expect(feeder.recommendedPortions).toBe(6);
    expect(feeder.mealDistribution).toEqual([2, 1, 2, 1]);
    expect(feeder.alternateDayPlan).toBeDefined();

    const transition = generateFoodTransitionPlan(994, 1650, 1750);
    expect(transition).toHaveLength(7);
    expect(transition[0].oldPct).toBe(90);
    expect(transition[6].newPct).toBe(100);
  });
});
