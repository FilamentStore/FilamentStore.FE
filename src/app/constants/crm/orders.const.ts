import { SelectOption } from '@models/crm/common.models';
import { OrderStatusTransition } from '@models/crm/orders.models';

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Нове',
  'on-hold': 'Очікує оплати',
  processing: 'Оплачено',
  completed: 'Відправлено',
  cancelled: 'Скасовано',
  refunded: 'Повернення',
  failed: 'Помилка оплати',
};

export const ORDER_STATUS_CLASSES: Record<string, string> = {
  pending: 'badge--pending',
  'on-hold': 'badge--onhold',
  processing: 'badge--processing',
  completed: 'badge--completed',
  cancelled: 'badge--cancelled',
  refunded: 'badge--refunded',
  failed: 'badge--failed',
};

export const ORDER_STATUS_TRANSITIONS: Record<string, OrderStatusTransition[]> =
  {
    pending: [
      { label: 'Реквізити надіслано', next: 'on-hold', kind: 'primary' },
    ],
    'on-hold': [
      { label: 'Оплата отримана', next: 'processing', kind: 'primary' },
    ],
    processing: [],
  };

export const ORDER_CANCELLABLE_STATUSES = new Set([
  'pending',
  'on-hold',
  'processing',
]);

export const ORDER_ACTIVE_STATUSES = new Set([
  'pending',
  'on-hold',
  'processing',
]);

export const ORDER_HISTORY_STATUSES = new Set([
  'completed',
  'cancelled',
  'failed',
  'refunded',
]);

export const ORDER_TTN_PATTERN = /^\d{14}$/;

export const ORDERS_PAGE_SIZE = 20;

export const ORDER_ACTIVE_STATUS_OPTIONS: SelectOption[] = [
  { value: '', label: 'Всі' },
  { value: 'pending', label: 'Нове' },
  { value: 'on-hold', label: 'Очікує оплати' },
  { value: 'processing', label: 'Оплачено' },
];

export const ORDER_HISTORY_STATUS_OPTIONS: SelectOption[] = [
  { value: '', label: 'Всі' },
  { value: 'completed', label: 'Відправлено' },
  { value: 'cancelled', label: 'Скасовано' },
  { value: 'refunded', label: 'Повернення' },
  { value: 'failed', label: 'Помилка' },
];
