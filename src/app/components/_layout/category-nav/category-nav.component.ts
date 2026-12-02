import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink, NavigationEnd } from '@angular/router';
import { filter, map, startWith } from 'rxjs/operators';
import { Store } from '@ngrx/store';
import { selectCategories } from '@store/config/config.selectors';

@Component({
  selector: 'app-category-nav',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './category-nav.component.html',
  styleUrl: './category-nav.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryNavComponent {
  private router = inject(Router);
  private store = inject(Store);

  // Loaded once at app start by ConfigEffects; no separate request here.
  readonly categories = this.store.selectSignal(selectCategories);

  private readonly routeChange$ = this.router.events.pipe(
    filter(e => e instanceof NavigationEnd),
    startWith(null),
  );

  readonly isHome = toSignal(
    this.routeChange$.pipe(map(() => this.checkIsHome())),
    { initialValue: this.checkIsHome() },
  );

  readonly activeCategoryId = toSignal(
    this.routeChange$.pipe(map(() => this.parseActiveCategoryId())),
    { initialValue: this.parseActiveCategoryId() },
  );

  private checkIsHome(): boolean {
    return this.router.url.split('?')[0] === '/';
  }

  private parseActiveCategoryId(): string | null {
    const query = this.router.url.split('?')[1];

    return query ? new URLSearchParams(query).get('category_id') : null;
  }
}
