import { CommonModule } from '@angular/common';
import { Component, HostBinding, Input } from '@angular/core';

export type SkeletonVariant =
  | 'product-grid'
  | 'product-cards'
  | 'product-slider'
  | 'categories'
  | 'product-detail'
  | 'search-results';

@Component({
  selector: 'app-skeleton',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './skeleton.component.html',
  styleUrl: './skeleton.component.scss',
})
export class SkeletonComponent {
  @Input() variant: SkeletonVariant = 'product-grid';
  @Input() count = 1;

  @HostBinding('class.skeleton-host--contents')
  get isContents(): boolean {
    return this.variant === 'product-cards';
  }

  get items(): number[] {
    return Array.from({ length: this.count }, (_, index) => index);
  }
}
