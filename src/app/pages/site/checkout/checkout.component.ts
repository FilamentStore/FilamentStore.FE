import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { toSignal } from '@angular/core/rxjs-interop';
import { forkJoin, of, Subject } from 'rxjs';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  switchMap,
} from 'rxjs/operators';

import { BreadcrumbComponent } from '@app/components/breadcrumb/breadcrumb.component';
import { SeoService } from '@app/services/seo.service';
import { NpMapModalComponent } from './np-map-modal/np-map-modal.component';
import {
  NovaPoshtaService,
  NpCity,
  NpWarehouse,
} from '@app/services/nova-poshta.service';
import { ProductsService } from '@app/services/tempService/products.service';
import { VariationsService } from '@app/services/tempService/variations.service';
import { OrdersService } from '@app/services/orders.service';
import { AuthService } from '@app/services/auth/auth.service';
import { selectCartEntries } from '@store/cart/cart.selectors';
import { selectCurrentUser } from '@store/auth/auth.selectors';
import { CartActions } from '@store/cart/cart.actions';
import { Product, ProductVariation } from '@app/models/product.models';
import { Address } from '@app/models/auth.models';
import { FALLBACK_TIER } from '@app/constants/pricing.const';
import {
  isInvalidVariation,
  parseInsufficientStock,
} from '@app/utils/api-error.util';
import { productsWord } from '@app/utils/catalog.util';
import { lineTotal, unitPrice } from '@app/utils/pricing.util';
import { selectPriceTiers } from '@store/config/config.selectors';

interface CartItem {
  product: Product;
  variation: ProductVariation;
  quantity: number;
}

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    BreadcrumbComponent,
    NpMapModalComponent,
  ],
  templateUrl: 'checkout.component.html',
  styleUrl: 'checkout.component.scss',
})
export class CheckoutComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(Store);
  private readonly np = inject(NovaPoshtaService);
  private readonly productsService = inject(ProductsService);
  private readonly variationsService = inject(VariationsService);
  private readonly ordersService = inject(OrdersService);
  private readonly auth = inject(AuthService);
  private readonly seo = inject(SeoService);

  private readonly entries = toSignal(this.store.select(selectCartEntries), {
    initialValue: [],
  });

  // ── Account (logged-in user) ──────────────────────────────────────────────

  private readonly user = this.store.selectSignal(selectCurrentUser);

  readonly savedAddresses = computed<Address[]>(
    () => this.user()?.addresses ?? [],
  );
  readonly activeSavedAddressId = signal<string | null>(null);

  // ── Cart ────────────────────────────────────────────────────────────────

  readonly cartItems = signal<CartItem[]>([]);
  readonly cartLoading = signal(true);

  readonly productsWord = productsWord;

  private readonly priceTiers = this.store.selectSignal(selectPriceTiers);

  private readonly tiers = computed(() => {
    const tiers = this.priceTiers();

    return tiers.length ? tiers : [FALLBACK_TIER];
  });

  readonly totalPrice = computed(() =>
    this.cartItems().reduce((sum, item) => sum + this.getLineTotal(item), 0),
  );

  readonly totalCount = computed(() =>
    this.cartItems().reduce((sum, item) => sum + item.quantity, 0),
  );

  // ── Nova Poshta ──────────────────────────────────────────────────────────

  readonly cities = signal<NpCity[]>([]);
  readonly warehouses = signal<NpWarehouse[]>([]);
  readonly citiesLoading = signal(false);
  readonly warehousesLoading = signal(false);
  readonly selectedCity = signal<NpCity | null>(null);
  readonly selectedWarehouse = signal<NpWarehouse | null>(null);
  readonly showCitiesDrop = signal(false);
  readonly showWarehousesDrop = signal(false);
  readonly showMapModal = signal(false);

  readonly filteredWarehouses = computed(() => {
    const q = (this.form.get('warehouseSearch')?.value ?? '').toLowerCase();
    const list = this.warehouses();

    if (!q) return list.slice(0, 30);

    return list
      .filter(
        w => w.Description.toLowerCase().includes(q) || w.Number.includes(q),
      )
      .slice(0, 30);
  });

  // ── Form ─────────────────────────────────────────────────────────────────

  readonly submitted = signal(false);
  readonly submitting = signal(false);
  readonly orderError = signal<string | null>(null);

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    phone: [
      '',
      [Validators.required, Validators.pattern(/^\+?[\d\s\-()]{10,15}$/)],
    ],
    telegram: [''],
    cityQuery: [''],
    warehouseSearch: [''],
    printerCertificate: [''],
    comment: [''],
  });

  private readonly citySearch$ = new Subject<string>();

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  ngOnInit(): void {
    this.seo.set({
      title: 'Оформлення замовлення',
      description: 'Оформлення замовлення Filament Store',
      noIndex: true,
    });
    this.loadCartItems();
    this.setupCitySearch();
    this.prefillFromAccount();
  }

  private prefillFromAccount(): void {
    const user = this.user();

    if (!this.auth.isLoggedIn() || !user) return;

    this.form.patchValue({
      name: user.name,
      phone: user.phone,
      telegram: user.telegram,
      printerCertificate: user.certif,
    });

    const defaultAddress =
      user.addresses.find(a => a.isDefault) ?? user.addresses[0];

    if (defaultAddress) {
      this.selectSavedAddress(defaultAddress);
    }
  }

  private loadCartItems(): void {
    const entries = this.entries();

    if (!entries.length) {
      this.cartLoading.set(false);

      return;
    }

    forkJoin(
      [...new Set(entries.map(e => e.productId))].map(productId =>
        forkJoin({
          product: this.productsService.getProduct(productId),
          variations: this.variationsService.getVariations(productId),
        }).pipe(
          map(({ product, variations }) =>
            entries
              .filter(e => e.productId === productId)
              .map(e => {
                const variation = variations.find(v => v.id === e.variationId);

                return variation
                  ? { product, variation, quantity: e.quantity }
                  : null;
              })
              .filter((c): c is CartItem => c !== null),
          ),
          catchError(() => of([] as CartItem[])),
        ),
      ),
    )
      .pipe(map(groups => groups.flat()))
      .subscribe({
        next: items => {
          this.cartItems.set(items);
          this.cartLoading.set(false);
        },
        error: () => this.cartLoading.set(false),
      });
  }

  private setupCitySearch(): void {
    this.citySearch$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap(q => {
          if (q.length < 2) return of([] as NpCity[]);
          this.citiesLoading.set(true);

          return this.np.searchCities(q);
        }),
      )
      .subscribe(cities => {
        this.cities.set(cities);
        this.citiesLoading.set(false);
        this.showCitiesDrop.set(cities.length > 0);
      });
  }

  // ── NP handlers ───────────────────────────────────────────────────────────

  onCityInput(event: Event): void {
    const q = (event.target as HTMLInputElement).value;

    this.selectedCity.set(null);
    this.selectedWarehouse.set(null);
    this.warehouses.set([]);
    this.activeSavedAddressId.set(null);
    if (q.length >= 2) {
      this.citySearch$.next(q);
    } else {
      this.cities.set([]);
      this.showCitiesDrop.set(false);
    }
  }

  selectCity(city: NpCity): void {
    this.selectedCity.set(city);
    this.selectedWarehouse.set(null);
    this.activeSavedAddressId.set(null);
    this.form.patchValue({ cityQuery: city.Present, warehouseSearch: '' });
    this.showCitiesDrop.set(false);
    this.cities.set([]);
    this.warehousesLoading.set(true);
    this.np.searchWarehouses(city.Ref).subscribe(list => {
      this.warehouses.set(list);
      this.warehousesLoading.set(false);
    });
  }

  onWarehouseInput(event: Event): void {
    const q = (event.target as HTMLInputElement).value;

    if (this.selectedWarehouse()) this.selectedWarehouse.set(null);
    this.activeSavedAddressId.set(null);
    this.showWarehousesDrop.set(q.length > 0 || this.warehouses().length > 0);
  }

  selectWarehouseFromDrop(w: NpWarehouse): void {
    this.selectedWarehouse.set(w);
    this.activeSavedAddressId.set(null);
    this.form.patchValue({ warehouseSearch: w.Description });
    this.showWarehousesDrop.set(false);
  }

  clearWarehouse(): void {
    this.selectedWarehouse.set(null);
    this.activeSavedAddressId.set(null);
    this.form.patchValue({ warehouseSearch: '' });
  }

  selectSavedAddress(address: Address): void {
    const city: NpCity = {
      Ref: '',
      Present: address.city,
      MainDescription: address.city,
      AreaDescription: '',
      SettlementTypeDescription: '',
    };
    const warehouse: NpWarehouse = {
      Ref: '',
      Description: address.warehouse,
      Number: '',
      CityRef: '',
      TypeOfWarehouse: '',
      Latitude: '',
      Longitude: '',
    };

    this.selectedCity.set(city);
    this.selectedWarehouse.set(warehouse);
    this.activeSavedAddressId.set(address.id);
    this.warehouses.set([]);
    this.cities.set([]);
    this.showCitiesDrop.set(false);
    this.showWarehousesDrop.set(false);
    this.form.patchValue({
      cityQuery: city.Present,
      warehouseSearch: warehouse.Description,
    });
  }

  openMapModal(): void {
    if (!this.selectedCity()?.Ref) return;
    this.showMapModal.set(true);
  }

  closeMapModal(): void {
    this.showMapModal.set(false);
  }

  onWarehouseSelected(w: NpWarehouse): void {
    this.selectedWarehouse.set(w);
    this.activeSavedAddressId.set(null);
    this.form.patchValue({ warehouseSearch: w.Description });
    this.showMapModal.set(false);
  }

  hideCitiesDrop(): void {
    setTimeout(() => this.showCitiesDrop.set(false), 150);
  }

  hideWarehousesDrop(): void {
    setTimeout(() => this.showWarehousesDrop.set(false), 150);
  }

  // ── Form helpers ──────────────────────────────────────────────────────────

  isInvalid(field: string): boolean {
    const ctrl = this.form.get(field);

    return !!ctrl && ctrl.invalid && (ctrl.dirty || ctrl.touched);
  }

  getUnitPrice(item: CartItem): number {
    return unitPrice(item.variation, this.tiers(), item.quantity);
  }

  getLineTotal(item: CartItem): number {
    return lineTotal(item.variation, this.tiers(), item.quantity);
  }

  private orderErrorMessage(err: unknown): string {
    if (isInvalidVariation(err)) {
      return 'Один із товарів більше недоступний. Поверніться до кошика, щоб оновити замовлення.';
    }

    const stock = parseInsufficientStock(err);
    const item = this.cartItems().find(
      i => i.variation.id === stock?.variationId,
    );

    if (!stock || !item) {
      return 'Не вдалося оформити замовлення. Спробуйте ще раз.';
    }

    return stock.available > 0
      ? `«${item.product.name}»: на складі лише ${stock.available} шт. Змініть кількість у кошику.`
      : `«${item.product.name}» немає в наявності. Видаліть товар з кошика.`;
  }

  // ── Submit ────────────────────────────────────────────────────────────────

  submit(): void {
    this.form.markAllAsTouched();

    const city = this.selectedCity();
    const warehouseOk = !!this.selectedWarehouse();

    if (this.form.invalid || !city || !warehouseOk) return;

    this.submitting.set(true);
    this.orderError.set(null);

    this.ordersService
      .create({
        customer_name: this.form.value.name!,
        phone: this.form.value.phone!,
        telegram: this.form.value.telegram || undefined,
        city: city.Present,
        warehouse: this.selectedWarehouse()!.Description,
        items: this.cartItems().map(i => ({
          variation_id: i.variation.id,
          quantity: i.quantity,
        })),
        certificate: this.form.value.printerCertificate || null,
        comment: this.form.value.comment || null,
      })
      .subscribe({
        next: () => {
          this.store.dispatch(CartActions.clear({}));
          this.submitting.set(false);
          this.submitted.set(true);
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          this.orderError.set(this.orderErrorMessage(err));
        },
      });
  }
}
