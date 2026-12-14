import { Brand, WcCategory } from '@models/config.models';
import { PriceTier } from '@models/pricing.models';

export interface ConfigState {
  categories: WcCategory[];
  brands: Brand[];
  loading: boolean;
  error: string | null;
  priceTiers: PriceTier[];
  pricingLoaded: boolean;
  pricingError: string | null;
}

export const initialConfigState: ConfigState = {
  categories: [],
  brands: [],
  loading: false,
  error: null,
  priceTiers: [],
  pricingLoaded: false,
  pricingError: null,
};
