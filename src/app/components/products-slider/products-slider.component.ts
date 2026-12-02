import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  computed,
  inject,
} from '@angular/core';
import { Store } from '@ngrx/store';
import {
  ProductCardComponent,
  ProductCardEvent,
} from '@app/components/product-card/product-card.component';
import { SkeletonComponent } from '@app/components/skeleton/skeleton.component';
import { CatalogCardItem } from '@app/utils/catalog-item.util';
import { selectFavoriteVariationIds } from '@store/favorites/favorites.selectors';
import { selectCartVariationIds } from '@store/cart/cart.selectors';

export type ProductSliderItem = CatalogCardItem;

@Component({
  selector: 'app-products-slider',
  standalone: true,
  imports: [ProductCardComponent, SkeletonComponent],
  templateUrl: './products-slider.component.html',
  styleUrl: './products-slider.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductsSliderComponent {
  private store = inject(Store);

  @Input() title = '';
  @Input() items: ProductSliderItem[] = [];
  @Input() loading = false;
  @Input() isOnRate = false;

  // The parent decides what to do with these events (e.g. dispatch to the store).
  // Do not dispatch here as well, or a favorite toggle runs twice and cancels out.
  @Output() addToCart = new EventEmitter<ProductCardEvent>();
  @Output() toggleFavorite = new EventEmitter<ProductCardEvent>();

  @ViewChild('track') trackEl?: ElementRef<HTMLElement>;

  private readonly favoriteIds = this.store.selectSignal(
    selectFavoriteVariationIds,
  );
  private readonly cartIds = this.store.selectSignal(selectCartVariationIds);

  readonly favoriteIdSet = computed(() => new Set(this.favoriteIds()));
  readonly cartIdSet = computed(() => new Set(this.cartIds()));

  scroll(dir: 1 | -1): void {
    const el = this.trackEl?.nativeElement;

    if (!el) return;

    const card = el.querySelector<HTMLElement>('.products-slider__card');
    const cardWidth = card ? card.offsetWidth + 20 : 300;

    el.scrollBy({ left: dir * cardWidth, behavior: 'smooth' });
  }
}
