import {
  CatalogVariationItem,
  Product,
  ProductVariation,
} from '@app/models/product.models';

export interface CatalogCardItem {
  product: Product;
  variation: ProductVariation;
}

export function toCatalogCardItem(item: CatalogVariationItem): CatalogCardItem {
  return {
    product: {
      id: item.product_id,
      name: item.product_name,
      brand: item.brand,
      category_id: item.category_id,
      short_description: '',
      description: '',
      images: item.product_images,
      status: item.product_status,
      slug: '',
      type: 'variable',
      attributes: [],
    },
    variation: {
      id: item.id,
      attributes: item.attributes.map(a => ({
        name: a.name,
        option: a.option,
      })),
      image: item.image ?? undefined,
      regular_price: item.regular_price,
      price_10: item.price_10 ?? '',
      price_100: item.price_100 ?? '',
      sale_price: item.sale_price,
      stock_quantity: item.stock_quantity,
      manage_stock: true,
      sku: item.sku,
      status: 'publish',
      weight: '',
      box_qty: item.box_qty,
      custom_name: item.custom_name,
    },
  };
}
