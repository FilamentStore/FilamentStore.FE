import {
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from '@app/components/confirm-dialog/confirm-dialog.component';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Store } from '@ngrx/store';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { ProductVariation } from '@app/models/product.models';
import { ColorValue, SimpleAttributeOption } from '@app/models/config.models';
import { PriceTier, PriceTierField } from '@app/models/pricing.models';
import { ATTRIBUTE_CONFIGS } from '@app/constants/attribute-configs';
import { MediaService } from '@app/services/tempService/media.service';
import { resolveTierPrices, validateTierPrices } from '@app/utils/pricing.util';
import { selectPriceTiers } from '@store/config/config.selectors';
import {
  VARIATION_PRICE_FIELDS,
  VARIATION_TIER_ERROR_KEY,
} from '@constants/crm/variations.const';
import {
  VariationSaveEvent,
  VariationSaveResult,
} from '@models/crm/variations.models';

@Component({
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: '[appVariationRow]',
  standalone: true,
  host: {
    '[class.low-stock]':
      'variation.stock_quantity > 0 && variation.stock_quantity < 5',
    '[class.out-of-stock]': 'variation.stock_quantity === 0',
    '[class.has-changes]': 'isDirty()',
    class: 'variation-row',
  },
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatSlideToggleModule,
    MatProgressSpinnerModule,
    MatCheckboxModule,
  ],
  templateUrl: './variation-row.component.html',
  styleUrl: './variation-row.component.scss',
})
export class VariationRowComponent implements OnInit {
  @Input({ required: true }) variation!: ProductVariation;
  @Input() skuPrefix = '';
  @Input() colorsList: ColorValue[] = [];
  @Input() simpleAttributes: Record<string, SimpleAttributeOption[]> = {
    color_type: [],
    weight: [],
    diameter: [],
    spool: [],
  };
  @Input() isSelected = false;
  @Output() selectionChange = new EventEmitter<boolean>();
  @Output() saveVariation = new EventEmitter<VariationSaveEvent>();
  @Output() deleteVariation = new EventEmitter<number>();
  @Output() dirtyChange = new EventEmitter<boolean>();

  private mediaService = inject(MediaService);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);
  private store = inject(Store);

  uploadingImage = signal(false);
  saving = signal(false);
  isDirty = signal(false);

  readonly tiers = this.store.selectSignal(selectPriceTiers);

  form = new FormGroup({
    custom_name: new FormControl(''),
    regular_price: new FormControl('', [Validators.required]),
    price_10: new FormControl(''),
    price_100: new FormControl(''),
    stock_quantity: new FormControl<number>(0, [
      Validators.required,
      Validators.min(0),
    ]),
    sku: new FormControl(''),
    weight: new FormControl(''),
    box_qty: new FormControl<number | null>(null, [Validators.min(1)]),
    status: new FormControl<'publish' | 'private'>('publish'),
  });

  private readonly priceValues = signal(this.form.getRawValue());

  readonly priceColumns = computed(() => {
    const tiers = this.tiers();

    return tiers.length
      ? tiers
      : [
          {
            tier: 1,
            min_qty: 1,
            max_qty: null,
            field: 'regular_price',
            label: 'Ціна',
          } satisfies PriceTier,
        ];
  });

  readonly priceHints = computed<
    Record<PriceTierField, { placeholder: string; hint: string }>
  >(() => {
    const v = this.priceValues();
    const tiers = this.tiers();
    const resolved = resolveTierPrices(
      {
        regular_price: v.regular_price,
        price_10: v.price_10,
        price_100: v.price_100,
      },
      tiers,
    );
    const result: Record<
      PriceTierField,
      { placeholder: string; hint: string }
    > = {
      regular_price: { placeholder: '0', hint: '' },
      price_10: { placeholder: '—', hint: '' },
      price_100: { placeholder: '—', hint: '' },
    };
    let lastOwnLabel = tiers[0]?.label ?? '';

    for (const r of resolved) {
      if (r.isOwn) {
        lastOwnLabel = r.tier.label;
        continue;
      }

      result[r.tier.field] = {
        placeholder: `= ${r.price}`,
        hint: `Не заповнено: діє ціна як для ${lastOwnLabel} — ${r.price} ₴`,
      };
    }

    return result;
  });

  priceTooltip(field: PriceTierField): string {
    return this.priceError(field) || this.priceHints()[field].hint;
  }

  ngOnInit(): void {
    this.patchFromVariation(this.variation);

    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.priceValues.set(this.form.getRawValue());
        this.isDirty.set(true);
        this.dirtyChange.emit(true);
        this.validatePrices();
      });
  }

  get combinationLabel(): string {
    return (
      this.variation.attributes
        .map(attribute => this.getOptionLabel(attribute.name, attribute.option))
        .join(' / ') || '—'
    );
  }

  priceControl(field: PriceTierField): FormControl<string | null> {
    return this.form.controls[field];
  }

  priceError(field: PriceTierField): string {
    const error = this.form.controls[field].errors?.[VARIATION_TIER_ERROR_KEY];

    return typeof error === 'string' ? error : '';
  }

  onImageClick(): void {
    const input = document.createElement('input');

    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (event: Event) => {
      const file = (event.target as HTMLInputElement).files?.[0];

      if (!file) return;
      this.uploadImage(file);
    };

    input.click();
  }

  save(): boolean {
    this.validatePrices();

    if (this.form.invalid || this.saving()) return false;

    this.saving.set(true);
    const value = this.form.getRawValue();

    this.saveVariation.emit({
      variationId: this.variation.id,
      variation: {
        custom_name: value.custom_name ?? '',
        regular_price: this.priceText(value.regular_price),
        price_10: this.priceText(value.price_10),
        price_100: this.priceText(value.price_100),
        stock_quantity: value.stock_quantity ?? 0,
        sku: value.sku || this.generateSku(),
        weight: value.weight ?? '',
        box_qty: value.box_qty ?? undefined,
        status: value.status ?? 'publish',
      },
      done: result => this.onSaveDone(result),
    });

    return true;
  }

  openDeleteDialog(): void {
    this.dialog
      .open(ConfirmDialogComponent, {
        data: {
          title: 'Видалити варіацію?',
          message: `Комбінацію "${this.combinationLabel}" буде видалено назавжди.`,
          confirmLabel: 'Видалити',
          cancelLabel: 'Скасувати',
        },
        width: '380px',
      })
      .afterClosed()
      .subscribe(confirmed => {
        if (confirmed) this.deleteVariation.emit(this.variation.id);
      });
  }

  getOptionLabel(attrName: string, option: string): string {
    const byName = this.getConfiguredOptions(attrName);
    const exact = byName.find(item => item.value === option);

    if (exact) return exact.label;

    for (const config of ATTRIBUTE_CONFIGS) {
      const match = this.getConfiguredOptions(config.label).find(
        item => item.value === option,
      );

      if (match) return match.label;
    }

    return option;
  }

  private onSaveDone(result: VariationSaveResult): void {
    this.saving.set(false);

    if (result.ok) {
      this.patchFromVariation(result.variation);
      this.isDirty.set(false);
      this.dirtyChange.emit(false);

      return;
    }

    if (result.field) {
      this.setTierError(result.field, result.message ?? 'Некоректна ціна');
    }
  }

  private patchFromVariation(v: ProductVariation): void {
    this.form.patchValue(
      {
        custom_name: v.custom_name ?? '',
        regular_price: v.regular_price,
        price_10: v.price_10 ?? '',
        price_100: v.price_100 ?? '',
        stock_quantity: v.stock_quantity,
        sku: v.sku,
        weight: v.weight,
        box_qty: v.box_qty ?? null,
        status: v.status,
      },
      { emitEvent: false },
    );
    this.priceValues.set(this.form.getRawValue());
    this.clearTierErrors();
  }

  private priceText(value: string | number | null | undefined): string {
    return value === null || value === undefined ? '' : String(value).trim();
  }

  private validatePrices(): void {
    this.clearTierErrors();

    const v = this.form.getRawValue();
    const error = validateTierPrices(
      {
        regular_price: v.regular_price ?? '',
        price_10: v.price_10 ?? '',
        price_100: v.price_100 ?? '',
      },
      this.tiers(),
    );

    if (error) this.setTierError(error.field, error.message);
  }

  private setTierError(field: PriceTierField, message: string): void {
    const control = this.form.controls[field];

    control.setErrors({
      ...(control.errors ?? {}),
      [VARIATION_TIER_ERROR_KEY]: message,
    });
    control.markAsTouched();
  }

  private clearTierErrors(): void {
    for (const field of VARIATION_PRICE_FIELDS) {
      const control = this.form.controls[field];
      const errors = control.errors;

      if (!errors?.[VARIATION_TIER_ERROR_KEY]) continue;

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { [VARIATION_TIER_ERROR_KEY]: _removed, ...rest } = errors;

      control.setErrors(Object.keys(rest).length ? rest : null);
    }
  }

  private getConfiguredOptions(
    attrName: string,
  ): { label: string; value: string }[] {
    const config = ATTRIBUTE_CONFIGS.find(item => item.label === attrName);

    if (!config) {
      return [];
    }

    if (config.type === 'color') {
      return this.colorsList.map(color => ({
        label: color.name,
        value: color.slug,
      }));
    }

    return (this.simpleAttributes[config.key] ?? []).map(option => ({
      label: option.name,
      value: option.slug,
    }));
  }

  private generateSku(): string {
    const attrPart = this.variation.attributes
      .map(attribute => attribute.option.trim())
      .filter(Boolean)
      .join('-');

    return this.slugify(
      [this.skuPrefix, attrPart].filter(Boolean).join('-') || 'variation',
    );
  }

  private slugify(value: string): string {
    return value
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^\u0000-\u007F\p{L}\p{N}-]+/gu, '');
  }

  private uploadImage(file: File): void {
    this.uploadingImage.set(true);
    this.mediaService.uploadImage(file).subscribe({
      next: image => {
        this.uploadingImage.set(false);
        this.saveVariation.emit({
          variationId: this.variation.id,
          variation: { image },
        });
      },
      error: () => this.uploadingImage.set(false),
    });
  }
}
