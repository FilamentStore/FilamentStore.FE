import { ROUTES } from '@constants/app.routes.const';
import { CrmNavItem, DashboardStatCard } from '@models/crm/layout.models';

const crm = `/${ROUTES.crm.root}`;
const configuration = `${crm}/${ROUTES.crm.configuration.root}`;

export const CRM_NAV_ITEMS: CrmNavItem[] = [
  {
    label: 'Дашборд',
    icon: 'dashboard',
    route: `${crm}/${ROUTES.crm.dashboard}`,
  },
  {
    label: 'Замовлення',
    icon: 'receipt_long',
    route: `${crm}/${ROUTES.crm.orders}`,
  },
  {
    label: 'Продукти',
    icon: 'inventory_2',
    route: `${crm}/${ROUTES.crm.products.root}`,
  },
];

export const CRM_CONFIG_NAV_ITEMS: CrmNavItem[] = [
  {
    label: 'Атрибути',
    icon: 'tune',
    route: `${configuration}/${ROUTES.crm.configuration.attributes}`,
  },
  {
    label: 'Категорії',
    icon: 'category',
    route: `${configuration}/${ROUTES.crm.configuration.categories}`,
  },
];

export const DASHBOARD_STATS: DashboardStatCard[] = [
  { label: 'Продукти', value: '0', icon: 'inventory_2', color: '#22a794' },
  { label: 'Замовлення', value: '0', icon: 'shopping_cart', color: '#5c6bc0' },
  { label: 'Клієнти', value: '0', icon: 'group', color: '#ef5350' },
  { label: 'Дохід', value: '₴0', icon: 'payments', color: '#66bb6a' },
];
