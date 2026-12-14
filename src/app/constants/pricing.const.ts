import { PriceTier } from '@app/models/pricing.models';

export const FALLBACK_TIER: PriceTier = {
  tier: 1,
  min_qty: 1,
  max_qty: null,
  field: 'regular_price',
  label: 'Ціна',
};
