export type CatalogSortOption = 'popular' | 'price-asc' | 'price-desc' | 'name';

export type CatalogFilterKey =
  | 'category'
  | 'brand'
  | 'color'
  | 'material'
  | 'diameter'
  | 'weight';

export type CatalogSelection = Record<CatalogFilterKey, ReadonlySet<string>>;

export type CatalogQueryParams = Record<string, string | undefined>;

export interface CatalogFilterOption {
  value: string;
  label: string;
}

export interface CatalogCheckGroup {
  key: CatalogFilterKey;
  title: string;
  options: CatalogFilterOption[];
}

export interface CatalogColorTip {
  name: string;
  x: number;
  y: number;
}
