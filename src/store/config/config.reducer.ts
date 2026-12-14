import { createReducer, on } from '@ngrx/store';
import { ConfigActions } from './config.actions';
import { initialConfigState } from './config.state';

export const configReducer = createReducer(
  initialConfigState,
  on(ConfigActions.load, state => ({ ...state, loading: true, error: null })),
  on(ConfigActions.loadSuccess, (state, { categories, brands }) => ({
    ...state,
    categories,
    brands,
    loading: false,
    error: null,
  })),
  on(ConfigActions.loadFailure, (state, { error }) => ({
    ...state,
    loading: false,
    error,
  })),

  on(ConfigActions.loadPricing, state => ({ ...state, pricingError: null })),
  on(ConfigActions.loadPricingSuccess, (state, { tiers }) => ({
    ...state,
    priceTiers: [...tiers].sort((a, b) => a.min_qty - b.min_qty),
    pricingLoaded: true,
    pricingError: null,
  })),
  on(ConfigActions.loadPricingFailure, (state, { error }) => ({
    ...state,
    pricingLoaded: true,
    pricingError: error,
  })),
);
