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

export interface TierPriceFields {
  regular_price: string;
  price_10?: string | null;
  price_100?: string | null;
}

export interface ResolvedTierPrice {
  tier: PriceTier;
  price: number;
  isOwn: boolean;
}
