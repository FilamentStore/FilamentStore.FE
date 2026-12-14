import {
  Component,
  OnInit,
  TemplateRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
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
import { isNotFound } from '@app/utils/api-error.util';
import { selectFavoriteItems } from '@store/favorites/favorites.selectors';
import { FavoriteItem } from '@store/favorites/favorites.state';
import { FavoritesActions } from '@store/favorites/favorites.actions';
import { selectCartVariationIds } from '@store/cart/cart.selectors';
import { CartActions } from '@store/cart/cart.actions';

const PRODUCT_NAMES_KEY = 'fs_product_names';

interface FavoriteCard {
  product: Product;
  variation: ProductVariation;
}

interface FavoriteGroup {
  productId: number;
  cards: FavoriteCard[];
  loaded: boolean;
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
  private snackBar = inject(MatSnackBar);
  private readonly unavailableNotice =
    viewChild.required<TemplateRef<unknown>>('unavailableNotice');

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

          if (!products.length) return of([] as FavoriteGroup[]);

          return forkJoin(
            products.map(product =>
              this.variationsService.getVariations(product.id).pipe(
                map((variations): FavoriteGroup => {
                  const wantedIds = pairs
                    .filter(p => p.productId === product.id)
                    .map(p => p.variationId);

                  return {
                    productId: product.id,
                    cards: variations
                      .filter(
                        v => v.status === 'publish' && wantedIds.includes(v.id),
                      )
                      .map(variation => ({ product, variation })),
                    loaded: true,
                  };
                }),
                catchError((err: unknown) =>
                  of<FavoriteGroup>({
                    productId: product.id,
                    cards: [],
                    loaded: isNotFound(err),
                  }),
                ),
              ),
            ),
          );
        }),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: groups => {
          const cards = groups.flatMap(g => g.cards);
          const failedIds = groups.filter(g => !g.loaded).map(g => g.productId);

          this.cards.set(cards);
          this.rememberNames(cards);
          this.removeUnavailable(
            pairs.filter(
              p =>
                !failedIds.includes(p.productId) &&
                !cards.some(c => c.variation.id === p.variationId),
            ),
          );
        },
        error: () => {},
      });
  }

  private removeUnavailable(items: FavoriteItem[]): void {
    if (!items.length) return;

    items.forEach(({ productId, variationId }) =>
      this.store.dispatch(FavoritesActions.toggle({ productId, variationId })),
    );

    const names = this.savedNames();

    this.snackBar.openFromTemplate(this.unavailableNotice(), {
      data: {
        names: items.flatMap(i => names[i.variationId] ?? []),
        text:
          items.length === 1
            ? 'Товар більше недоступний, ми прибрали його з обраного'
            : 'Деякі товари більше недоступні, ми прибрали їх з обраного',
      },
      duration: 8000,
      horizontalPosition: 'center',
      verticalPosition: 'top',
    });
  }

  private savedNames(): Record<number, string> {
    return JSON.parse(localStorage.getItem(PRODUCT_NAMES_KEY) ?? '{}');
  }

  private rememberNames(cards: FavoriteCard[]): void {
    const names = this.savedNames();

    cards.forEach(({ product, variation }) => {
      names[variation.id] = variation.custom_name?.trim() || product.name;
    });
    localStorage.setItem(PRODUCT_NAMES_KEY, JSON.stringify(names));
  }

  closeNotice(): void {
    this.snackBar.dismiss();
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
