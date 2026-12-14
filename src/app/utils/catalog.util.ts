import { ParamMap } from '@angular/router';
import {
  CatalogFilterKey,
  CatalogQueryParams,
  CatalogSelection,
  CatalogSortOption,
} from '@app/models/catalog.models';
import {
  CATALOG_DEFAULT_SORT,
  CATALOG_FILTER_PARAMS,
  CATALOG_SORT_API,
} from '@app/constants/catalog.const';

const FILTER_KEYS = Object.keys(CATALOG_FILTER_PARAMS) as CatalogFilterKey[];

function buildSelection(
  read: (key: CatalogFilterKey) => string[],
): CatalogSelection {
  return {
    category: new Set(read('category')),
    brand: new Set(read('brand')),
    color: new Set(read('color')),
    material: new Set(read('material')),
    diameter: new Set(read('diameter')),
    weight: new Set(read('weight')),
  };
}

export function emptyCatalogSelection(): CatalogSelection {
  return buildSelection(() => []);
}

export function selectionFromParams(params: ParamMap): CatalogSelection {
  return buildSelection(key =>
    (params.get(CATALOG_FILTER_PARAMS[key]) ?? '').split(',').filter(Boolean),
  );
}

export function selectionToParams(
  selection: CatalogSelection,
): CatalogQueryParams {
  return Object.fromEntries(
    FILTER_KEYS.map(key => [
      CATALOG_FILTER_PARAMS[key],
      [...selection[key]].join(',') || undefined,
    ]),
  );
}

export function selectionSize(selection: CatalogSelection): number {
  return FILTER_KEYS.reduce((sum, key) => sum + selection[key].size, 0);
}

export function sortFromParams(params: ParamMap): CatalogSortOption {
  const sort = params.get('sort');

  return sort && Object.hasOwn(CATALOG_SORT_API, sort)
    ? (sort as CatalogSortOption)
    : CATALOG_DEFAULT_SORT;
}

export function pageFromParams(params: ParamMap): number {
  const page = Math.floor(Number(params.get('page')));

  return Number.isFinite(page) && page > 1 ? page : 1;
}

export function buildPageNumbers(
  total: number,
  current: number,
  delta: number,
): (number | null)[] {
  const pages: (number | null)[] = [];

  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || Math.abs(i - current) <= delta) {
      pages.push(i);
    } else if (pages[pages.length - 1] !== null) {
      pages.push(null);
    }
  }

  return pages;
}

export function productsWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;

  if (mod10 === 1 && mod100 !== 11) return 'товар';

  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'товари';

  return 'товарів';
}
