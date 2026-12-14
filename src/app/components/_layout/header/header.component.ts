import { Component, computed, inject, signal } from '@angular/core';
import { Store } from '@ngrx/store';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { selectFavoritesCount } from '@store/favorites/favorites.selectors';
import { selectCartItemsCount } from '@store/cart/cart.selectors';
import { selectToken } from '@store/auth/auth.selectors';
import { JwtService } from '@app/services/auth/jwt.service';
import { IconBadgeComponent } from '@app/components/icon-badge/icon-badge.component';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
} from '@angular/router';
import { distinctUntilChanged, filter, fromEvent, map, startWith } from 'rxjs';
import { NavbarComponent } from '../navbar/navbar.component';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, NavbarComponent, IconBadgeComponent],
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss'],
})
export class HeaderComponent {
  private readonly store = inject(Store);
  private readonly jwt = inject(JwtService);
  private readonly router = inject(Router);

  readonly favoritesCount = toSignal(this.store.select(selectFavoritesCount), {
    initialValue: 0,
  });
  readonly cartCount = toSignal(this.store.select(selectCartItemsCount), {
    initialValue: 0,
  });

  private readonly authToken = this.store.selectSignal(selectToken);

  readonly isLoggedIn = computed(() => {
    const token = this.authToken();

    return !!token && !this.jwt.isExpired(token);
  });

  readonly navLinks = [
    { label: 'Головна', path: '/' },
    { label: 'Каталог', path: '/catalog' },
    { label: 'Про нас', path: '/about' },
    { label: 'Доставка', path: '/shipping' },
  ];

  isMenuOpen = false;

  isHome = signal(this.isHomePath(this.router.url));
  isAtTop = signal(true);

  get isTransparent(): boolean {
    return this.isHome() && this.isAtTop();
  }

  constructor() {
    this.router.events
      .pipe(
        filter(e => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(e => {
        this.isHome.set(
          this.isHomePath((e as NavigationEnd).urlAfterRedirects),
        );
      });

    fromEvent(window, 'scroll', { passive: true })
      .pipe(
        map(() => window.scrollY < 10),
        startWith(window.scrollY < 10),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe(atTop => this.isAtTop.set(atTop));
  }

  // Контакти — у футері кожної сторінки
  scrollToContacts(): void {
    document
      .getElementById('contacts')
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  private isHomePath(url: string): boolean {
    return url === '/' || url === '' || url.split('?')[0] === '/';
  }
}
