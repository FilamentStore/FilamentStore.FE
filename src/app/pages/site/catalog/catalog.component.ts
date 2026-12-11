import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Subject, catchError, defer, of, switchMap, tap, timer } from 'rxjs';
import {
  CatalogCheckGroup,
  CatalogColorTip,
  CatalogFilterKey,
  CatalogFilterOption,
  CatalogQueryParams,
  CatalogSelection,
  CatalogSortOption,
} from '@app/models/catalog.models';
import {
  CATALOG_DEFAULT_COLLAPSED,
  CATALOG_DEFAULT_SORT,
  CATALOG_FILTER_DEBOUNCE_MS,
  CATALOG_PAGINATION_DELTA,
  CATALOG_PER_PAGE,
  CATALOG_PILL_ICON_COUNT,
  CATALOG_SEO,
  CATALOG_SKELETON_COUNT,
  CATALOG_SORT_API,
} from '@app/constants/catalog.const';
import {
  buildPageNumbers,
  emptyCatalogSelection,
  pageFromParams,
  productsWord,
  selectionFromParams,
  selectionSize,
  selectionToParams,
  sortFromParams,
} from '@app/utils/catalog.util';
import {
  CatalogCardItem,
  toCatalogCardItem,
} from '@app/utils/catalog-item.util';
import { switchBackground } from '@app/utils/color.util';
import { SimpleAttributeOption } from '@app/models/config.models';
import { VariationsService } from '@app/services/tempService/variations.service';
import { SeoService } from '@app/services/seo.service';
import {
  ProductCardComponent,
  ProductCardEvent,
} from '@app/components/product-card/product-card.component';
import { BreadcrumbComponent } from '@app/components/breadcrumb/breadcrumb.component';
import { SkeletonComponent } from '@app/components/skeleton/skeleton.component';
import {
  selectAttributeColors,
  selectAttributeSimpleAttributes,
} from '@store/attributes/attributes.selectors';
import { selectFavoriteVariationIds } from '@store/favorites/favorites.selectors';
import { FavoritesActions } from '@store/favorites/favorites.actions';
import { selectBrands, selectCategories } from '@store/config/config.selectors';
import { selectCartVariationIds } from '@store/cart/cart.selectors';
import { CartActions } from '@store/cart/cart.actions';

@Component({
  selector: 'app-catalog',
  standalone: true,
  imports: [ProductCardComponent, BreadcrumbComponent, SkeletonComponent],
  templateUrl: './catalog.component.html',
  styleUrl: './catalog.component.scss',
})
export class CatalogComponent implements OnInit {
  private readonly variationsService = inject(VariationsService);
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly seo = inject(SeoService);
  private readonly filterChange$ = new Subject<boolean>();

  readonly pillIconCount = CATALOG_PILL_ICON_COUNT;
  readonly skeletonCount = CATALOG_SKELETON_COUNT;
  readonly productsWord = productsWord;
  readonly swatchBackground = switchBackground;

  readonly items = signal<CatalogCardItem[]>([]);
  readonly loading = signal(false);
  readonly sort = signal<CatalogSortOption>(CATALOG_DEFAULT_SORT);
  readonly currentPage = signal(1);
  readonly totalItems = signal(0);
  readonly totalPages = signal(0);
  readonly selection = signal<CatalogSelection>(emptyCatalogSelection());
  readonly filtersOpen = signal(false);
  readonly collapsedGroups = signal<ReadonlySet<CatalogFilterKey>>(
    new Set(CATALOG_DEFAULT_COLLAPSED),
  );
  readonly colorTip = signal<CatalogColorTip | null>(null);

  private readonly favoriteIdList = toSignal(
    this.store.select(selectFavoriteVariationIds),
    { initialValue: [] },
  );
  private readonly cartIdList = toSignal(
    this.store.select(selectCartVariationIds),
    { initialValue: [] },
  );
  private readonly categories = toSignal(this.store.select(selectCategories), {
    initialValue: [],
  });
  private readonly brands = toSignal(this.store.select(selectBrands), {
    initialValue: [],
  });
  private readonly simpleAttributes = toSignal(
    this.store.select(selectAttributeSimpleAttributes),
    { initialValue: {} as Record<string, SimpleAttributeOption[]> },
  );
  readonly colors = toSignal(this.store.select(selectAttributeColors), {
    initialValue: [],
  });

  readonly favoriteIds = computed(() => new Set(this.favoriteIdList()));
  readonly cartIds = computed(() => new Set(this.cartIdList()));

  readonly categoryOptions = computed<CatalogFilterOption[]>(() =>
    this.categories().map(c => ({ value: String(c.id), label: c.name })),
  );

  readonly checkGroups = computed<CatalogCheckGroup[]>(() =>
    [
      {
        key: 'category' as const,
        title: 'Матеріал',
        options: this.categoryOptions(),
      },
      {
        key: 'brand' as const,
        title: 'Бренд',
        options: this.brands().map(b => ({ value: b.name, label: b.name })),
      },
      {
        key: 'weight' as const,
        title: 'Вага',
        options: (this.simpleAttributes()['weight'] ?? []).map(w => ({
          value: w.slug,
          label: w.name,
        })),
      },
    ].filter(group => group.options.length > 0),
  );

  readonly activeFiltersCount = computed(() => selectionSize(this.selection()));

  readonly pageNumbers = computed(() =>
    buildPageNumbers(
      this.totalPages(),
      this.currentPage(),
      CATALOG_PAGINATION_DELTA,
    ),
  );

  ngOnInit(): void {
    this.seo.set(CATALOG_SEO);

    this.filterChange$
      .pipe(
        switchMap(immediate =>
          immediate ? of(null) : timer(CATALOG_FILTER_DEBOUNCE_MS),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() =>
        this.navigate(
          { ...selectionToParams(this.selection()), page: '1' },
          true,
        ),
      );

    this.route.queryParamMap
      .pipe(
        tap(params => {
          this.sort.set(sortFromParams(params));
          this.currentPage.set(pageFromParams(params));
          this.selection.set(selectionFromParams(params));
        }),
        switchMap(() => this.fetch()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(response => {
        this.items.set(response?.items.map(toCatalogCardItem) ?? []);

        if (response) {
          this.totalItems.set(response.total);
          this.totalPages.set(response.totalPages);
        }

        this.loading.set(false);
      });
  }

  goToPage(page: number): void {
    const target = Math.max(1, Math.min(page, this.totalPages()));

    if (target === this.currentPage()) return;

    this.navigate({
      ...selectionToParams(this.selection()),
      page: String(target),
    });
  }

  selectCategory(id: string | null): void {
    this.selection.update(selection => ({
      ...selection,
      category: new Set(id ? [id] : []),
    }));
    this.filterChange$.next(false);
  }

  toggleFilter(key: CatalogFilterKey, value: string): void {
    this.selection.update(selection => {
      const next = new Set(selection[key]);

      if (!next.delete(value)) next.add(value);

      return { ...selection, [key]: next };
    });
    this.filterChange$.next(false);
  }

  resetFilters(): void {
    this.selection.set(emptyCatalogSelection());
    this.filterChange$.next(true);
  }

  openFilters(): void {
    this.filtersOpen.set(true);
  }

  closeFilters(): void {
    this.filtersOpen.set(false);
  }

  toggleGroup(key: CatalogFilterKey): void {
    this.collapsedGroups.update(groups => {
      const next = new Set(groups);

      if (!next.delete(key)) next.add(key);

      return next;
    });
  }

  showColorTip(event: MouseEvent, name: string): void {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();

    this.colorTip.set({ name, x: rect.left + rect.width / 2, y: rect.top });
  }

  hideColorTip(): void {
    this.colorTip.set(null);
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

  onToggleFavorite(event: ProductCardEvent): void {
    this.store.dispatch(
      FavoritesActions.toggle({
        productId: event.product.id,
        variationId: event.variation.id,
      }),
    );
  }

  private fetch() {
    return defer(() => {
      this.loading.set(true);

      if (window.scrollY > 0) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      return this.variationsService.getCatalogVariations({
        page: this.currentPage(),
        per_page: CATALOG_PER_PAGE,
        sort: CATALOG_SORT_API[this.sort()],
        ...selectionToParams(this.selection()),
      });
    }).pipe(catchError(() => of(null)));
  }

  private navigate(queryParams: CatalogQueryParams, replaceUrl = false): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }
}
