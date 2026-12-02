import { AttributeValue } from '@models/product.models';
import { SelectOption } from '@models/crm/common.models';

export const DEFAULT_PRODUCT_ATTRIBUTES: AttributeValue[] = [
  { name: 'Тип кольору', options: [] },
  { name: 'Колір', options: [] },
  { name: 'Вага', options: [] },
  { name: 'Діаметр', options: [] },
  { name: 'Розмір котушки', options: [] },
];

export const PRODUCT_STATUS_OPTIONS: SelectOption[] = [
  { value: 'publish', label: 'Активний' },
  { value: 'draft', label: 'Чернетка' },
  { value: 'private', label: 'Прихований' },
];

export const PRODUCT_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: '', label: 'Всі статуси' },
  { value: 'publish', label: 'Активні' },
  { value: 'draft', label: 'Чернетки' },
  { value: 'private', label: 'Приховані' },
];

export const PRODUCTS_LIST_COLUMNS = [
  'image',
  'name',
  'brand',
  'variations',
  'status',
  'actions',
];

export const PRODUCT_FORM_VARIATIONS_TAB_INDEX = 2;
