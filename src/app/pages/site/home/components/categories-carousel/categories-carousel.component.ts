import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { WcCategory } from '@app/models/config.models';
import { SkeletonComponent } from '@app/components/skeleton/skeleton.component';

const COUNT_UP_MS = 900;

@Component({
  selector: 'app-categories-carousel',
  standalone: true,
  imports: [RouterLink, SkeletonComponent],
  templateUrl: './categories-carousel.component.html',
  styleUrl: './categories-carousel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoriesCarouselComponent {
  readonly categories = input<WcCategory[]>([]);
  readonly loading = input(false);

  private readonly stockEl = viewChild<ElementRef<HTMLElement>>('stock');

  readonly stockVisible = signal(false);
  readonly shownCount = signal(0);

  readonly spans = computed(() => {
    const n = this.categories().length;
    const span = (columns: number): number =>
      columns - (n % columns || columns) || columns;

    return { 2: span(2), 3: span(3), 4: span(4) };
  });

  readonly stockLabel = computed(() => {
    const n = this.categories().length;
    const mod10 = n % 10;
    const mod100 = n % 100;

    if (mod10 === 1 && mod100 !== 11) return ['доступний', 'матеріал'];
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
      return ['доступні', 'матеріали'];
    }

    return ['доступних', 'матеріалів'];
  });

  constructor() {
    effect(onCleanup => {
      const el = this.stockEl()?.nativeElement;

      if (!el) return;

      if (typeof IntersectionObserver === 'undefined') {
        this.stockVisible.set(true);

        return;
      }

      const observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          this.stockVisible.set(true);
          observer.disconnect();
        },
        { threshold: 0.6 },
      );

      observer.observe(el);
      onCleanup(() => observer.disconnect());
    });

    effect(onCleanup => {
      const total = this.categories().length;

      if (!this.stockVisible()) return;

      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.shownCount.set(total);

        return;
      }

      const start = performance.now();
      let frame = 0;

      const tick = (now: number): void => {
        const progress = Math.min((now - start) / COUNT_UP_MS, 1);
        const eased = 1 - Math.pow(1 - progress, 3);

        this.shownCount.set(Math.round(eased * total));
        if (progress < 1) frame = requestAnimationFrame(tick);
      };

      frame = requestAnimationFrame(tick);
      onCleanup(() => cancelAnimationFrame(frame));
    });
  }

  pad(value: number): string {
    return String(value).padStart(2, '0');
  }
}
