import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { Brand, WcCategory } from '@models/config.models';
import { PriceTier } from '@models/pricing.models';

export const ConfigActions = createActionGroup({
  source: 'Config',
  events: {
    Load: emptyProps(),
    'Load Success': props<{ categories: WcCategory[]; brands: Brand[] }>(),
    'Load Failure': props<{ error: string }>(),

    'Load Pricing': emptyProps(),
    'Load Pricing Success': props<{ tiers: PriceTier[] }>(),
    'Load Pricing Failure': props<{ error: string }>(),
  },
});
