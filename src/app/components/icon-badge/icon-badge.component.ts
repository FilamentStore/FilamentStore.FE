import { Component, input } from '@angular/core';

export type IconBadgeTone = 'default' | 'brand' | 'dark';

@Component({
  selector: 'app-icon-badge',
  standalone: true,
  template: `
    @if (count() > 0) {
      <span
        class="badge"
        [class.badge--brand]="tone() === 'brand'"
        [class.badge--dark]="tone() === 'dark'"
      >
        {{ count() > 99 ? '99+' : count() }}
      </span>
    }
  `,
  styleUrl: './icon-badge.component.scss',
})
export class IconBadgeComponent {
  count = input.required<number>();
  tone = input<IconBadgeTone>('default');
}
