import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BreadcrumbComponent } from '@app/components/breadcrumb/breadcrumb.component';
import { SeoService } from '@app/services/seo.service';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [BreadcrumbComponent, RouterLink],
  templateUrl: 'about.component.html',
  styleUrl: 'about.component.scss',
})
export class AboutComponent implements OnInit {
  private seo = inject(SeoService);

  readonly photos = Array.from(
    { length: 10 },
    (_, i) => `assets/images/about-us/${i}.png`,
  );

  readonly stats = [
    { icon: 'truck', title: 'Доставка', text: 'по всій Україні' },
    { icon: 'layers', title: '30+', text: 'відтінків у каталозі' },
    { icon: 'cube', title: 'Власний відбір', text: 'перевірених матеріалів' },
    { icon: 'bolt', title: 'Швидка', text: 'обробка замовлень' },
  ];

  ngOnInit(): void {
    if (window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    this.seo.set({
      title: 'Про нас',
      description:
        'Filament Store — українська компанія з продажу філаменту для 3D друку. Дізнайтесь більше про нашу команду та цінності.',
      canonical: 'https://filamentstore.com.ua/about',
    });
  }
}
