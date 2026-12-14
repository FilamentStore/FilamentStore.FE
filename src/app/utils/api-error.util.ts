import { HttpErrorResponse } from '@angular/common/http';
import { PriceTierField } from '@app/models/pricing.models';

interface WpErrorBody {
  code?: string;
  message?: string;
  data?: Record<string, unknown>;
}

function body(err: unknown): WpErrorBody | null {
  if (!(err instanceof HttpErrorResponse)) return null;

  const b = err.error;

  return b && typeof b === 'object' ? (b as WpErrorBody) : null;
}

export function apiErrorMessage(err: unknown, fallback: string): string {
  return body(err)?.message?.trim() || fallback;
}

export function isNotFound(err: unknown): boolean {
  return err instanceof HttpErrorResponse && err.status === 404;
}

export function isInvalidVariation(err: unknown): boolean {
  return body(err)?.code === 'invalid_variation';
}

export interface InvalidPriceTiersError {
  field: PriceTierField;
  message: string;
}

export function parseInvalidPriceTiers(
  err: unknown,
): InvalidPriceTiersError | null {
  const b = body(err);

  if (b?.code !== 'invalid_price_tiers') return null;

  const field = b.data?.['field'];

  return {
    field:
      field === 'price_10' || field === 'price_100' ? field : 'regular_price',
    message: b.message ?? 'Некоректні ціни',
  };
}

export interface InsufficientStockError {
  variationId: number;
  available: number;
  message: string;
}

export function parseInsufficientStock(
  err: unknown,
): InsufficientStockError | null {
  const b = body(err);

  if (b?.code !== 'insufficient_stock') return null;

  return {
    variationId: Number(b.data?.['variation_id']),
    available: Number(b.data?.['available'] ?? 0),
    message: b.message ?? 'Недостатньо товару на складі',
  };
}
