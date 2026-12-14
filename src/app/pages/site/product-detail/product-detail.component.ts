import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { toSignal } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { Product, ProductVariation } from '@app/models/product.models';
import {
  Brand,
  ColorValue,
  SimpleAttributeOption,
} from '@app/models/config.models';
import { ProductsService } from '@app/services/tempService/products.service';
import { VariationsService } from '@app/services/tempService/variations.service';
import { SeoService } from '@app/services/seo.service';
import {
  BreadcrumbComponent,
  BreadcrumbItem,
} from '@app/components/breadcrumb/breadcrumb.component';
import { SkeletonComponent } from '@app/components/skeleton/skeleton.component';
import { ATTRIBUTE_CONFIGS } from '@app/constants/attribute-configs';
import { FALLBACK_TIER } from '@app/constants/pricing.const';
import { isNotFound } from '@app/utils/api-error.util';
import {
  discountPercent,
  findTier,
  resolveTierPrices,
} from '@app/utils/pricing.util';
import {
  selectAttributeColors,
  selectAttributeSimpleAttributes,
} from '@store/attributes/attributes.selectors';
import { selectBrands, selectPriceTiers } from '@store/config/config.selectors';
import { selectFavoriteVariationIds } from '@store/favorites/favorites.selectors';
import { FavoritesActions } from '@store/favorites/favorites.actions';
import { selectCartVariationIds } from '@store/cart/cart.selectors';
import { CartActions } from '@store/cart/cart.actions';
import { ROUTES } from '@app/constants/app.routes.const';
import { switchBackground } from '@app/utils/color.util';

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, BreadcrumbComponent, SkeletonComponent],
  templateUrl: './product-detail.component.html',
  styleUrl: './product-detail.component.scss',
})
export class ProductDetailComponent implements OnInit {
  readonly swatchBackground = switchBackground;
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private location = inject(Location);
  private productsService = inject(ProductsService);
  private variationsService = inject(VariationsService);
  private store = inject(Store);
  private seo = inject(SeoService);

  readonly product = signal<Product | null>(null);
  readonly variations = signal<ProductVariation[]>([]);
  readonly activeVariation = signal<ProductVariation | null>(null);
  readonly loading = signal(true);
  readonly notFound = signal(false);
  readonly cartAnimating = signal(false);
  readonly favAnimating = signal(false);
  readonly quantity = signal(1);
  readonly reviewsCount = 5;
  private readonly favoriteVariationIds = toSignal(
    this.store.select(selectFavoriteVariationIds),
    { initialValue: [] as number[] },
  );
  private readonly cartVariationIds = toSignal(
    this.store.select(selectCartVariationIds),
    { initialValue: [] as number[] },
  );

  readonly isFavorite = computed(() =>
    this.favoriteVariationIds().includes(this.activeVariation()?.id ?? -1),
  );
  readonly isInCart = computed(() =>
    this.cartVariationIds().includes(this.activeVariation()?.id ?? -1),
  );

  private colors = toSignal(this.store.select(selectAttributeColors), {
    initialValue: [] as ColorValue[],
  });
  private simpleAttributes = toSignal(
    this.store.select(selectAttributeSimpleAttributes),
    { initialValue: {} as Record<string, SimpleAttributeOption[]> },
  );
  private brands = toSignal(this.store.select(selectBrands), {
    initialValue: [] as Brand[],
  });
  private priceTiers = this.store.selectSignal(selectPriceTiers);

  private readonly tiers = computed(() => {
    const tiers = this.priceTiers();

    return tiers.length ? tiers : [FALLBACK_TIER];
  });

  readonly brandName = computed(() => {
    const slug = this.product()?.brand;

    if (!slug) return null;

    return this.brands().find(b => b.slug === slug)?.name ?? slug;
  });

  readonly displayName = computed(() => {
    const p = this.product();
    const v = this.activeVariation();

    if (!p) return '';

    if (v?.custom_name?.trim()) return v.custom_name.trim();

    const parts = (v?.attributes ?? []).map(a =>
      this.resolveOptionName(a.name, a.option),
    );

    return parts.length ? `${p.name} ${parts.join(' ')}` : p.name;
  });

  readonly breadcrumbs = computed<BreadcrumbItem[]>(() => {
    const p = this.product();

    return p
      ? [
          { label: 'Каталог', route: '/' + ROUTES.site.catalog },
          { label: p.name },
        ]
      : [{ label: 'Каталог', route: '/' + ROUTES.site.catalog }];
  });

  readonly selectedAttrs = computed(() => {
    const v = this.activeVariation();

    if (!v) return new Map<string, string>();

    return new Map(
      v.attributes.map(a => [a.name, a.option] as [string, string]),
    );
  });

  readonly tierRows = computed(() => {
    const v = this.activeVariation();

    if (!v) return [];

    const rows = resolveTierPrices(v, this.tiers());

    return rows.map(row => ({
      ...row,
      discount: discountPercent(row.price, rows[0].price),
    }));
  });

  readonly activeTier = computed(
    () => findTier(this.tiers(), this.quantity())?.tier ?? null,
  );

  readonly maxQuantity = computed(() =>
    Math.max(1, this.activeVariation()?.stock_quantity ?? 1),
  );

  readonly stockStatus = computed(() => {
    const qty = this.activeVariation()?.stock_quantity ?? 0;

    if (qty === 0) return 'out';
    if (qty <= 5) return 'low';

    return 'in';
  });

  readonly activeImage = computed(() => {
    const v = this.activeVariation();
    const p = this.product();

    return v?.image ?? p?.images?.[0] ?? null;
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('productId'));

    if (!id || isNaN(id)) {
      void this.router.navigate(['/not-found']);

      return;
    }

    const queryVariationId = Number(
      this.route.snapshot.queryParamMap.get('variationId'),
    );

    forkJoin({
      product: this.productsService.getProduct(id),
      variations: this.variationsService.getVariations(id),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ product, variations }) => {
          if (product.status !== 'publish') {
            this.showNotFound();

            return;
          }

          const varList = Array.isArray(variations) ? variations : [];
          const published = varList.filter(v => v.status === 'publish');
          const initial =
            (queryVariationId
              ? published.find(v => v.id === queryVariationId)
              : null) ??
            published[0] ??
            null;

          this.product.set(product);
          this.variations.set(published);
          this.activeVariation.set(initial);
          this.seo.set({
            title: product.name,
            description: product.short_description
              ? product.short_description.replace(/<[^>]*>/g, '')
              : `Купити ${product.name} в Україні. Філамент для 3D друку від Filament Store.`,
            ogImage: product.images?.[0]?.src,
          });
        },
        error: (err: unknown) => {
          if (isNotFound(err)) this.showNotFound();
        },
      });
  }

  private showNotFound(): void {
    this.notFound.set(true);
    this.seo.set({
      title: 'Товар не знайдено',
      description: 'Товар не знайдено або він більше недоступний',
      noIndex: true,
    });
  }

  selectOption(attrName: string, option: string): void {
    const current = new Map(this.selectedAttrs());

    current.set(attrName, option);

    // Exact match — all attrs align
    let match = this.variations().find(v =>
      [...current.entries()].every(([name, opt]) =>
        v.attributes.some(a => a.name === name && a.option === opt),
      ),
    );

    // Best-match fallback — keep as many current attrs as possible
    if (!match) {
      const candidates = this.variations().filter(v =>
        v.attributes.some(a => a.name === attrName && a.option === option),
      );

      let bestScore = -1;

      for (const candidate of candidates) {
        const score = [...current.entries()].filter(([name, opt]) =>
          candidate.attributes.some(a => a.name === name && a.option === opt),
        ).length;

        if (score > bestScore) {
          bestScore = score;
          match = candidate;
        }
      }
    }

    if (match) {
      this.activeVariation.set(match);
      this.setQuantity(this.quantity());
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { variationId: match.id },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
  }

  isOptionAvailable(attrName: string, option: string): boolean {
    const current = this.selectedAttrs();

    return this.variations().some(
      v =>
        v.attributes.some(a => a.name === attrName && a.option === option) &&
        [...current.entries()]
          .filter(([name]) => name !== attrName)
          .every(([name, opt]) =>
            v.attributes.some(a => a.name === name && a.option === opt),
          ),
    );
  }

  isColorAttr(attrName: string): boolean {
    return ATTRIBUTE_CONFIGS.find(c => c.label === attrName)?.type === 'color';
  }

  resolveOptionName(attrName: string, slug: string): string {
    const config = ATTRIBUTE_CONFIGS.find(c => c.label === attrName);

    if (!config) return slug;
    if (config.type === 'color') {
      return this.colors().find(c => c.slug === slug)?.name ?? slug;
    }

    return (
      this.simpleAttributes()[config.key]?.find(o => o.slug === slug)?.name ??
      slug
    );
  }

  getColorHex(slug: string): string[] {
    return this.colors().find(c => c.slug === slug)?.hex ?? ['#ccc'];
  }

  setQuantity(quantity: number): void {
    this.quantity.set(Math.min(this.maxQuantity(), Math.max(1, quantity)));
  }

  onQuantityChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const quantity = parseInt(input.value, 10);

    if (!isNaN(quantity)) this.setQuantity(quantity);

    input.value = String(this.quantity());
  }

  toggleFavorite(): void {
    const product = this.product();
    const variation = this.activeVariation();

    if (product && variation) {
      const willFavorite = !this.isFavorite();

      this.store.dispatch(
        FavoritesActions.toggle({
          productId: product.id,
          variationId: variation.id,
        }),
      );

      if (willFavorite) {
        this.favAnimating.set(true);
        setTimeout(() => this.favAnimating.set(false), 900);
      }
    }
  }

  addToCart(): void {
    const product = this.product();
    const variation = this.activeVariation();

    if (product && variation) {
      this.cartAnimating.set(true);
      this.store.dispatch(
        CartActions.add({
          productId: product.id,
          variationId: variation.id,
          quantity: this.quantity(),
        }),
      );
      setTimeout(() => this.cartAnimating.set(false), 650);
    }
  }

  goBack(): void {
    this.location.back();
  }

  goToCart(): void {
    void this.router.navigate(['/cart']);
  }
}
