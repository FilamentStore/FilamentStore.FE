import {
  CatalogFilterKey,
  CatalogSortOption,
} from '@app/models/catalog.models';
import { CatalogFilters } from '@app/models/product.models';

export const CATALOG_PER_PAGE = 24;

export const CATALOG_FILTER_DEBOUNCE_MS = 350;

export const CATALOG_PAGINATION_DELTA = 2;

export const CATALOG_PILL_ICON_COUNT = 5;

export const CATALOG_SKELETON_COUNT = 8;

export const CATALOG_DEFAULT_SORT: CatalogSortOption = 'popular';

export const CATALOG_DEFAULT_COLLAPSED: readonly CatalogFilterKey[] = ['brand'];

export const CATALOG_SORT_API: Record<
  CatalogSortOption,
  NonNullable<CatalogFilters['sort']>
> = {
  popular: 'popularity',
  name: 'name',
  'price-asc': 'price_asc',
  'price-desc': 'price_desc',
};

export const CATALOG_FILTER_PARAMS: Record<CatalogFilterKey, string> = {
  category: 'category_id',
  brand: 'brand',
  color: 'attribute_color',
  material: 'attribute_material',
  diameter: 'attribute_diameter',
  weight: 'attribute_weight',
};

export const CATALOG_SEO = {
  title: 'Каталог філаментів',
  description:
    'Великий вибір філаменту для 3D друку: PLA, PETG, ABS, TPU та інші матеріали. Фільтрація за кольором, діаметром та брендом.',
  canonical: 'https://filamentstore.com.ua/catalog',
} as const;
