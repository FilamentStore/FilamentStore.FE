import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

interface FooterLink {
  label: string;
  path: string;
}

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './footer.component.html',
  styleUrls: ['./footer.component.scss'],
})
export class FooterComponent {
  readonly currentYear = new Date().getFullYear();

  readonly navLinks: FooterLink[] = [
    { label: 'Головна', path: '/' },
    { label: 'Каталог', path: '/catalog' },
    { label: 'Про нас', path: '/about' },
    { label: 'Доставка', path: '/shipping' },
  ];

  // TODO: замінити на реальні посилання на акаунти магазину
  readonly socials = {
    instagram: 'https://www.instagram.com/',
    tiktok: 'https://www.tiktok.com/',
  };
}
