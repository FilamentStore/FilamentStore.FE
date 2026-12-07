import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, finalize, forkJoin, map, of, switchMap } from 'rxjs';
import { ProductsService } from '@app/services/tempService/products.service';
import { VariationsService } from '@app/services/tempService/variations.service';
import {
  ProductCardComponent,
  ProductCardEvent,
} from '@app/components/product-card/product-card.component';
import { BreadcrumbComponent } from '@app/components/breadcrumb/breadcrumb.component';
import { SeoService } from '@app/services/seo.service';
import { SkeletonComponent } from '@app/components/skeleton/skeleton.component';
import { Product, ProductVariation } from '@app/models/product.models';
import { selectFavoriteItems } from '@store/favorites/favorites.selectors';
import { FavoritesActions } from '@store/favorites/favorites.actions';
import { selectCartVariationIds } from '@store/cart/cart.selectors';
import { CartActions } from '@store/cart/cart.actions';

interface FavoriteCard {
  product: Product;
  variation: ProductVariation;
}

@Component({
  selector: 'app-favorites',
  standalone: true,
  imports: [
    RouterLink,
    ProductCardComponent,
    BreadcrumbComponent,
    SkeletonComponent,
  ],
  templateUrl: './favorites.component.html',
  styleUrl: './favorites.component.scss',
})
export class FavoritesComponent implements OnInit {
  private store = inject(Store);
  private productsService = inject(ProductsService);
  private variationsService = inject(VariationsService);
  private seo = inject(SeoService);

  readonly favoriteItems = toSignal(this.store.select(selectFavoriteItems), {
    initialValue: [] as { productId: number; variationId: number }[],
  });
  readonly cartVariationIds = toSignal(
    this.store.select(selectCartVariationIds),
    { initialValue: [] as number[] },
  );

  readonly cards = signal<FavoriteCard[]>([]);
  readonly loading = signal(true);

  ngOnInit(): void {
    this.seo.set({
      title: 'Обране',
      description: 'Список обраних товарів Filament Store',
      noIndex: true,
    });
    const pairs = this.favoriteItems();

    if (!pairs.length) {
      this.loading.set(false);

      return;
    }

    const uniqueProductIds = [...new Set(pairs.map(p => p.productId))];

    this.productsService
      .getProducts({
        status: 'publish',
        include: uniqueProductIds,
        perPage: uniqueProductIds.length,
      })
      .pipe(
        switchMap(response => {
          const products = response.products;

          if (!products.length) return of([]);

          return forkJoin(
            products.map(product =>
              this.variationsService.getVariations(product.id).pipe(
                map(variations => {
                  const wantedIds = pairs
                    .filter(p => p.productId === product.id)
                    .map(p => p.variationId);

                  return variations
                    .filter(
                      v => v.status === 'publish' && wantedIds.includes(v.id),
                    )
                    .map(variation => ({ product, variation }));
                }),
                catchError(() => of([])),
              ),
            ),
          ).pipe(map(groups => (groups as FavoriteCard[][]).flat()));
        }),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: cards => this.cards.set(cards),
        error: () => {},
      });
  }

  onToggleFavorite(event: ProductCardEvent): void {
    this.store.dispatch(
      FavoritesActions.toggle({
        productId: event.product.id,
        variationId: event.variation.id,
      }),
    );
    this.cards.update(list =>
      list.filter(c => c.variation.id !== event.variation.id),
    );
  }

  onAddToCart(event: ProductCardEvent): void {
    this.store.dispatch(
      CartActions.add({
        productId: event.product.id,
        variationId: event.variation.id,
        quantity: event.quantity,
      }),
    );
  }
}
