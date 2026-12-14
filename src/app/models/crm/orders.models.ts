export interface OrderStatusTransition {
  label: string;
  next: string;
  kind: 'primary' | 'danger';
}
