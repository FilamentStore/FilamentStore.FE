import { ProductVariation } from '@models/product.models';
import { PriceTierField } from '@models/pricing.models';

export type VariationSaveResult =
  | { ok: true; variation: ProductVariation }
  | { ok: false; field?: PriceTierField; message?: string };

export interface VariationSaveEvent {
  variationId: number;
  variation: Partial<ProductVariation>;
  done?: (result: VariationSaveResult) => void;
}
