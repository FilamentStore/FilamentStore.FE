export interface OrderItem {
  variation_id: number;
  product_name: string;
  sku: string;
  quantity: number;
  price: string;
  subtotal: string;
  unit_price: string;
  tier: number | null;
  image?: { id: number; src: string };
  attributes?: Record<string, string>;
}

export interface Order {
  id: number;
  status: string;
  created_at: string;
  total: string;
  currency: string;
  customer_name: string;
  phone: string;
  telegram: string | null;
  city: string;
  warehouse: string;
  comment: string | null;
  certificate: string | null;
  ttn: string | null;
  cancel_reason: string | null;
  items: OrderItem[];
}

export interface OrdersFilters {
  search?: string;
  status?: string;
  page?: number;
  per_page?: number;
}

export interface OrdersResponse {
  orders: Order[];
  total: number;
  totalPages: number;
}

export interface PatchOrderDto {
  customer_name?: string;
  phone?: string;
  telegram?: string;
  city?: string;
  warehouse?: string;
  comment?: string;
}

export interface CreateOrderDto {
  customer_name: string;
  phone: string;
  telegram?: string;
  city?: string;
  warehouse?: string;
  items: { variation_id: number; quantity: number }[];
  certificate?: string | null;
  comment?: string | null;
}
