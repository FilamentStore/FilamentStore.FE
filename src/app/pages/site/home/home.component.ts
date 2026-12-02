import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { catchError, finalize, map, of } from 'rxjs';
import { SeoService } from '@app/services/seo.service';
import { VariationsService } from '@app/services/tempService/variations.service';
import { ProductCardEvent } from '@app/components/product-card/product-card.component';
import {
  ProductsSliderComponent,
  ProductSliderItem,
} from '@app/components/products-slider/products-slider.component';
import { toCatalogCardItem } from '@app/utils/catalog-item.util';
import { CategoriesCarouselComponent } from './components/categories-carousel/categories-carousel.component';
import { FavoritesActions } from '@store/favorites/favorites.actions';
import { CartActions } from '@store/cart/cart.actions';
import {
  selectCategories,
  selectConfigLoading,
} from '@store/config/config.selectors';
import {
  HERO_SLIDES,
  HERO_SLIDE_INTERVAL_MS,
  HERO_SWIPE_THRESHOLD_PX,
  HERO_VISIBILITY_THRESHOLD,
  HOME_SEO,
  HOME_SLIDER_LIMIT,
} from '@constants/home.const';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, ProductsSliderComponent, CategoriesCarouselComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent implements OnInit {
  private store = inject(Store);
  private variationsService = inject(VariationsService);
  private seo = inject(SeoService);
  private destroyRef = inject(DestroyRef);
  private document = inject(DOCUMENT);

  private readonly heroEl = viewChild<ElementRef<HTMLElement>>('hero');

  readonly slides = HERO_SLIDES;

  readonly activeIndex = signal(0);
  /** True while the hero is off-screen or the tab is hidden: autoplay and ambient animations stop. */
  readonly heroPaused = signal(false);

  readonly newArrivals = signal<ProductSliderItem[]>([]);
  readonly newArrivalsLoading = signal(true);
  readonly popularItems = signal<ProductSliderItem[]>([]);
  readonly popularLoading = signal(true);

  // Categories are already loaded once at app start (ConfigEffects); reuse them.
  readonly categories = this.store.selectSignal(selectCategories);
  readonly categoriesLoading = this.store.selectSignal(selectConfigLoading);

  private timer?: ReturnType<typeof setInterval>;
  private touchStartX = 0;
  private heroInView = true;

  constructor() {
    afterNextRender(() => this.watchHeroVisibility());
    this.destroyRef.onDestroy(() => this.stopTimer());
  }

  ngOnInit(): void {
    this.seo.set(HOME_SEO);
    this.startTimer();
    this.loadNewest();
  }

  // ── Data loading ──────────────────────────────────────────────────────────

  // Both sliders show the same newest items for now (one request).
  private loadNewest(): void {
    this.variationsService
      .getNewest(HOME_SLIDER_LIMIT)
      .pipe(
        map(res => res.items.map(toCatalogCardItem)),
        catchError(() => of([] as ProductSliderItem[])),
        finalize(() => {
          this.newArrivalsLoading.set(false);
          this.popularLoading.set(false);
        }),
      )
      .subscribe(items => {
        this.newArrivals.set(items);
        this.popularItems.set(items);
      });
  }

  // ── Hero slider ───────────────────────────────────────────────────────────

  goTo(index: number): void {
    this.activeIndex.set(index);
    this.restartTimer();
  }

  onTouchStart(event: TouchEvent): void {
    this.touchStartX = event.touches[0].clientX;
  }

  onTouchEnd(event: TouchEvent): void {
    const delta = this.touchStartX - event.changedTouches[0].clientX;

    if (Math.abs(delta) < HERO_SWIPE_THRESHOLD_PX) return;

    this.step(delta > 0 ? 1 : -1);
    this.restartTimer();
  }

  private step(dir: 1 | -1): void {
    const count = this.slides.length;

    this.activeIndex.update(i => (i + dir + count) % count);
  }

  private startTimer(): void {
    this.stopTimer();
    this.timer = setInterval(() => this.step(1), HERO_SLIDE_INTERVAL_MS);
  }

  private stopTimer(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  private restartTimer(): void {
    if (this.heroPaused()) return;
    this.startTimer();
  }

  /** Pause the slider when the hero scrolls out of view or the tab goes to the background. */
  private watchHeroVisibility(): void {
    const hero = this.heroEl()?.nativeElement;

    const update = (): void => {
      const paused = !this.heroInView || this.document.hidden;

      if (paused === this.heroPaused()) return;

      this.heroPaused.set(paused);

      if (paused) this.stopTimer();
      else this.startTimer();
    };

    const onVisibility = (): void => update();

    this.document.addEventListener('visibilitychange', onVisibility);
    this.destroyRef.onDestroy(() =>
      this.document.removeEventListener('visibilitychange', onVisibility),
    );

    if (!hero || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        this.heroInView = entry.isIntersecting;
        update();
      },
      { threshold: HERO_VISIBILITY_THRESHOLD },
    );

    observer.observe(hero);
    this.destroyRef.onDestroy(() => observer.disconnect());
  }

  // ── Event passthrough ─────────────────────────────────────────────────────

  onAddToCart(event: ProductCardEvent): void {
    this.store.dispatch(
      CartActions.add({
        productId: event.product.id,
        variationId: event.variation.id,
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
}
