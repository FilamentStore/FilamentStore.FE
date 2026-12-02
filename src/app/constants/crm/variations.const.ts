import { PriceTierField } from '@models/pricing.models';

export const VARIATION_PRICE_FIELDS: readonly PriceTierField[] = [
  'regular_price',
  'price_10',
  'price_100',
];

export const VARIATION_TIER_ERROR_KEY = 'tierPrice';
