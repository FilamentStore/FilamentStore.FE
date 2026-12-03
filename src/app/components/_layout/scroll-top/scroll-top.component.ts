import { Component, HostListener, computed, signal } from '@angular/core';

// Кнопка починає проявлятися після SHOW_START px прокрутки
// і стає повністю видимою на SHOW_END px.
const SHOW_START = 300;
const SHOW_END = 900;

@Component({
  selector: 'app-scroll-top',
  standalone: true,
  templateUrl: './scroll-top.component.html',
  styleUrl: './scroll-top.component.scss',
})
export class ScrollTopComponent {
  readonly progress = signal(0);
  readonly isVisible = computed(() => this.progress() > 0);

  @HostListener('window:scroll')
  onScroll(): void {
    const value = (window.scrollY - SHOW_START) / (SHOW_END - SHOW_START);

    this.progress.set(Math.min(1, Math.max(0, value)));
  }

  scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
