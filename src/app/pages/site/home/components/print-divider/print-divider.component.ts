import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';

const REVEAL_THRESHOLD = 0.25;

@Component({
  selector: 'app-print-divider',
  standalone: true,
  templateUrl: './print-divider.component.html',
  styleUrl: './print-divider.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrintDividerComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly visible = signal(false);
  readonly inView = signal(false);

  constructor() {
    afterNextRender(() => this.watchVisibility());
  }

  private watchVisibility(): void {
    if (typeof IntersectionObserver === 'undefined') {
      this.visible.set(true);
      this.inView.set(true);

      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        this.inView.set(entry.isIntersecting);
        if (entry.isIntersecting) this.visible.set(true);
      },
      { threshold: REVEAL_THRESHOLD },
    );

    observer.observe(this.host.nativeElement);
    this.destroyRef.onDestroy(() => observer.disconnect());
  }
}
