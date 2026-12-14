import { Component, inject, signal } from '@angular/core';
import {
  RouterOutlet,
  RouterLink,
  RouterLinkActive,
  Router,
} from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { Store } from '@ngrx/store';
import { AuthService } from '@app/services/auth/auth.service';
import { ROUTES } from '@app/constants/app.routes.const';
import { selectCurrentUser } from '@store/auth/auth.selectors';
import {
  CRM_CONFIG_NAV_ITEMS,
  CRM_NAV_ITEMS,
} from '@constants/crm/layout.const';

@Component({
  selector: 'app-crm-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatDividerModule,
  ],
  templateUrl: './crm-shell.component.html',
  styleUrl: './crm-shell.component.scss',
})
export class CrmShellComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly store = inject(Store);

  public sidenavOpen = signal(true);
  public configOpen = signal(false);
  public currentUser = this.store.selectSignal(selectCurrentUser);

  public readonly navItems = CRM_NAV_ITEMS;
  public readonly configItems = CRM_CONFIG_NAV_ITEMS;

  toggleSidenav(): void {
    this.sidenavOpen.update(v => !v);
  }

  onSidenavToggle(): void {
    setTimeout(() => window.dispatchEvent(new Event('resize')), 300);
  }

  toggleConfig(): void {
    this.configOpen.update(v => !v);
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate([
      `/${ROUTES.crm.root}/${ROUTES.crm.auth.root}/${ROUTES.crm.auth.login}`,
    ]);
  }
}
