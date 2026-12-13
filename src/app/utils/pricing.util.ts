import {
  PriceTier,
  PriceTierField,
  ResolvedTierPrice,
  TierPriceFields,
  TierPriceValue,
} from '@app/models/pricing.models';

export function isTierPriceSet(value: TierPriceValue): boolean {
  return value !== null && value !== undefined && String(value).trim() !== '';
}

function toNumber(value: TierPriceValue): number {
  const n = isTierPriceSet(value) ? Number(value) : NaN;

  return Number.isFinite(n) ? n : 0;
}

function sortedTiers(tiers: readonly PriceTier[]): PriceTier[] {
  return [...tiers].sort((a, b) => a.min_qty - b.min_qty);
}

export function resolveTierPrices(
  v: TierPriceFields,
  tiers: readonly PriceTier[],
): ResolvedTierPrice[] {
  let previous = toNumber(v.regular_price);

  return sortedTiers(tiers).map(tier => {
    const raw = v[tier.field];
    const own = tier.field === 'regular_price' || isTierPriceSet(raw);
    const price = own ? toNumber(raw) : previous;

    previous = price;

    return { tier, price, isOwn: own };
  });
}

export function discountPercent(price: number, basePrice: number): number {
  if (basePrice <= 0 || price >= basePrice) return 0;

  return Math.round((1 - price / basePrice) * 100);
}

export function tierPrices(
  v: TierPriceFields,
  tiers: readonly PriceTier[],
): Record<number, number> {
  return Object.fromEntries(
    resolveTierPrices(v, tiers).map(r => [r.tier.tier, r.price]),
  );
}

export function findTier(
  tiers: readonly PriceTier[],
  qty: number,
): PriceTier | null {
  return (
    tiers.find(
      t => qty >= t.min_qty && (t.max_qty === null || qty <= t.max_qty),
    ) ?? null
  );
}

export function unitPrice(
  v: TierPriceFields,
  tiers: readonly PriceTier[],
  qty: number,
): number {
  const tier = findTier(tiers, qty);

  if (!tier) return toNumber(v.regular_price);

  return tierPrices(v, tiers)[tier.tier] ?? toNumber(v.regular_price);
}

export function lineTotal(
  v: TierPriceFields,
  tiers: readonly PriceTier[],
  qty: number,
): number {
  return unitPrice(v, tiers, qty) * qty;
}

export function tierLabel(
  tiers: readonly PriceTier[],
  tier: number | null | undefined,
): string | null {
  if (tier === null || tier === undefined) return null;

  return tiers.find(t => t.tier === tier)?.label ?? null;
}

export function minTierPrice(
  v: TierPriceFields,
  tiers: readonly PriceTier[],
): number {
  const prices = resolveTierPrices(v, tiers).map(r => r.price);

  return prices.length ? Math.min(...prices) : toNumber(v.regular_price);
}

export function hasSinglePrice(
  v: TierPriceFields,
  tiers: readonly PriceTier[],
): boolean {
  return new Set(resolveTierPrices(v, tiers).map(r => r.price)).size <= 1;
}

export interface NextTierHint {
  missingQty: number;
  price: number;
  tier: PriceTier;
}

export function nextTierHint(
  v: TierPriceFields,
  tiers: readonly PriceTier[],
  qty: number,
): NextTierHint | null {
  const current = unitPrice(v, tiers, qty);
  const next = resolveTierPrices(v, tiers).find(
    r => r.tier.min_qty > qty && r.price < current,
  );

  return next
    ? {
        missingQty: next.tier.min_qty - qty,
        price: next.price,
        tier: next.tier,
      }
    : null;
}

export function boxBreakdown(
  qty: number,
  boxQty: number | null | undefined,
): { boxes: number; loose: number } | null {
  if (!boxQty || boxQty <= 1 || qty < boxQty) return null;

  return { boxes: Math.floor(qty / boxQty), loose: qty % boxQty };
}

export interface TierValidationError {
  field: PriceTierField;
  message: string;
}

export function validateTierPrices(
  v: TierPriceFields,
  tiers: readonly PriceTier[],
): TierValidationError | null {
  let prev: { field: PriceTierField; label: string; price: number } | null =
    null;

  for (const tier of sortedTiers(tiers)) {
    const raw = v[tier.field];

    if (!isTierPriceSet(raw)) continue;

    const price = Number(raw);

    if (!Number.isFinite(price) || price < 0) {
      return { field: tier.field, message: 'Некоректна ціна' };
    }

    if (prev && price > prev.price) {
      return {
        field: tier.field,
        message: `Ціна для «${tier.label}» не може бути більшою, ніж для «${prev.label}» (${prev.price} ₴)`,
      };
    }

    prev = { field: tier.field, label: tier.label, price };
  }

  return null;
}
