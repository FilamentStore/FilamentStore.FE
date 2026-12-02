export type PriceTierField = 'regular_price' | 'price_10' | 'price_100';

export interface PriceTier {
  tier: number;
  min_qty: number;
  max_qty: number | null;
  field: PriceTierField;
  label: string;
}

export interface PricingConfigResponse {
  tiers: PriceTier[];
}

export type TierPriceValue = string | number | null | undefined;

export interface TierPriceFields {
  regular_price: TierPriceValue;
  price_10?: TierPriceValue;
  price_100?: TierPriceValue;
}

export interface ResolvedTierPrice {
  tier: PriceTier;
  price: number;
  isOwn: boolean;
}
