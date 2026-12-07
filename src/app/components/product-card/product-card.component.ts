import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { toSignal } from '@angular/core/rxjs-interop';
import { Product, ProductVariation } from '@app/models/product.models';
import { SimpleAttributeOption } from '@app/models/config.models';
import { PriceTier } from '@app/models/pricing.models';
import { ATTRIBUTE_CONFIGS } from '@app/constants/attribute-configs';
import { findTier, resolveTierPrices } from '@app/utils/pricing.util';
import { playCartAnimation } from '@app/utils/cart-button-animation.util';
import {
  selectAttributeColors,
  selectAttributeSimpleAttributes,
} from '@store/attributes/attributes.selectors';
import { selectBrands, selectPriceTiers } from '@store/config/config.selectors';

export interface ProductCardEvent {
  product: Product;
  variation: ProductVariation;
  quantity: number;
}

const FALLBACK_TIER: PriceTier = {
  tier: 1,
  min_qty: 1,
  max_qty: null,
  field: 'regular_price',
  label: 'Ціна',
};

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [],
  templateUrl: './product-card.component.html',
  styleUrl: './product-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCardComponent {
  product = input.required<Product>();
  variation = input.required<ProductVariation>();
  isFavorite = input<boolean>(false);
  isInCart = input<boolean>(false);
  isOnRate = input<boolean>(false);

  addToCart = output<ProductCardEvent>();
  toggleFavorite = output<ProductCardEvent>();
  readonly cartAnimating = signal(false);
  readonly favAnimating = signal(false);
  readonly quantity = signal(1);

  private cartBtn = viewChild<ElementRef<HTMLButtonElement>>('cartBtn');
  private store = inject(Store);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  private favTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.favTimer));
  }

  private colors = toSignal(this.store.select(selectAttributeColors), {
    initialValue: [],
  });
  private simpleAttributes = toSignal(
    this.store.select(selectAttributeSimpleAttributes),
    { initialValue: {} as Record<string, SimpleAttributeOption[]> },
  );
  private brands = toSignal(this.store.select(selectBrands), {
    initialValue: [],
  });
  private priceTiers = this.store.selectSignal(selectPriceTiers);

  private readonly tiers = computed(() => {
    const tiers = this.priceTiers();

    return tiers.length ? tiers : [FALLBACK_TIER];
  });

  readonly brandName = computed(() => {
    const slug = this.product().brand;

    if (!slug) return null;

    return this.brands().find(b => b.slug === slug)?.name ?? slug;
  });

  readonly image = computed(() => {
    const v = this.variation();
    const p = this.product();

    return v.image ?? p.images?.[0] ?? null;
  });

  readonly tierRows = computed(() =>
    resolveTierPrices(this.variation(), this.tiers()),
  );

  readonly activeTier = computed(
    () => findTier(this.tiers(), this.quantity())?.tier ?? null,
  );

  readonly displayName = computed(() => {
    const v = this.variation();

    if (v.custom_name?.trim()) return v.custom_name.trim();

    const name = this.product().name;
    const parts = v.attributes.map(a =>
      this.resolveOptionName(a.name, a.option),
    );

    return parts.length ? `${name} ${parts.join(' ')}` : name;
  });

  readonly isOutOfStock = computed(() => this.variation().stock_quantity === 0);

  readonly maxQuantity = computed(() => {
    const qty = this.variation().stock_quantity;

    return qty > 0 ? qty : Infinity;
  });

  readonly colorAttr = computed(() => {
    const attr = this.variation().attributes.find(a => a.name === 'Колір');

    if (!attr) return null;

    return this.colors().find(c => c.slug === attr.option) ?? null;
  });

  readonly colorSwatchBg = computed(() => {
    const hex = this.colorAttr()?.hex;

    if (!hex?.length) return null;
    if (hex.length === 1) return hex[0];

    const step = 100 / hex.length;
    const stops = hex
      .flatMap((h, i) => [`${h} ${i * step}%`, `${h} ${(i + 1) * step}%`])
      .join(', ');

    return `linear-gradient(90deg, ${stops})`;
  });

  private resolveOptionName(attrName: string, slug: string): string {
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

  navigateToDetail(): void {
    void this.router.navigate(['/product', this.product().id], {
      queryParams: { variationId: this.variation().id },
    });
  }

  changeQuantity(delta: number): void {
    this.quantity.update(q =>
      Math.min(this.maxQuantity(), Math.max(1, q + delta)),
    );
  }

  onCartClick(): void {
    if (this.cartAnimating()) return;

    if (this.isInCart()) {
      void this.router.navigate(['/cart']);

      return;
    }

    const btn = this.cartBtn()?.nativeElement;

    if (!btn) return;

    this.cartAnimating.set(true);
    void playCartAnimation(btn, this.colorSwatchBg() ?? undefined).then(() =>
      this.cartAnimating.set(false),
    );
    this.addToCart.emit({
      product: this.product(),
      variation: this.variation(),
      quantity: this.quantity(),
    });
  }

  onToggleFavorite(): void {
    this.favAnimating.set(true);
    clearTimeout(this.favTimer);
    this.favTimer = setTimeout(() => this.favAnimating.set(false), 850);
    this.toggleFavorite.emit({
      product: this.product(),
      variation: this.variation(),
      quantity: this.quantity(),
    });
  }
}
