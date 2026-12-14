import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  computed,
  inject,
  signal,
  viewChildren,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import {
  MatCheckboxModule,
  MatCheckboxChange,
} from '@angular/material/checkbox';
import { VariationRowComponent } from '@pages/crm/products/variation-row/variation-row.component';
import { Store } from '@ngrx/store';
import { selectPriceTiers } from '@store/config/config.selectors';
import {
  apiErrorMessage,
  parseInvalidPriceTiers,
} from '@app/utils/api-error.util';
import { AttributeValue, ProductVariation } from '@models/product.models';
import { ColorValue, SimpleAttributeOption } from '@app/models/config.models';
import { ATTRIBUTE_CONFIGS } from '@app/constants/attribute-configs';
import { VariationsService } from '@app/services/tempService/variations.service';
import { VariationSaveEvent } from '@models/crm/variations.models';
import { SelectOption } from '@models/crm/common.models';
import { cartesianProduct, optionKey } from '@utils/crm/variations.util';

@Component({
  selector: 'app-tab-variations',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    MatFormFieldModule,
    MatSelectModule,
    MatSnackBarModule,
    MatCheckboxModule,
    VariationRowComponent,
  ],
  templateUrl: './tab-variations.component.html',
  styleUrl: './tab-variations.component.scss',
})
export class TabVariationsComponent implements OnChanges {
  @Input({ required: true }) productId!: number;
  @Input() skuPrefix = '';
  @Input() attributes: AttributeValue[] = [];
  @Input() colorsList: ColorValue[] = [];
  @Input() simpleAttributes: Record<string, SimpleAttributeOption[]> = {
    color_type: [],
    weight: [],
    diameter: [],
    spool: [],
  };

  @Input() hasUnsavedAttributes = false;
  @Output() variationsChange = new EventEmitter<ProductVariation[]>();
  @Output() saveAndGenerate = new EventEmitter<void>();
  @Output() saveAndAdd = new EventEmitter<void>();

  private variationsService = inject(VariationsService);
  private snackBar = inject(MatSnackBar);
  private store = inject(Store);

  readonly priceTiers = this.store.selectSignal(selectPriceTiers);

  readonly variations = signal<ProductVariation[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly selectedFilters = signal<Record<string, string[]>>({});

  private readonly dirtyIds = signal(new Set<number>());
  readonly hasDirtyVariations = computed(() => this.dirtyIds().size > 0);
  readonly dirtyCount = computed(() => this.dirtyIds().size);

  private readonly rows = viewChildren(VariationRowComponent);
  readonly savingAll = signal(false);
  private batch: {
    pending: Set<number>;
    saved: number;
    failed: number;
  } | null = null;

  saveAll(): void {
    if (this.savingAll()) return;

    const dirtyRows = this.rows().filter(row => row.isDirty());

    if (!dirtyRows.length) return;

    this.batch = {
      pending: new Set(dirtyRows.map(row => row.variation.id)),
      saved: 0,
      failed: 0,
    };
    this.savingAll.set(true);

    for (const row of dirtyRows) {
      if (!row.save()) this.settleBatch(row.variation.id, false);
    }
  }

  private isInBatch(variationId: number): boolean {
    return !!this.batch?.pending.has(variationId);
  }

  private settleBatch(variationId: number, ok: boolean): void {
    if (!this.batch?.pending.delete(variationId)) return;

    if (ok) this.batch.saved++;
    else this.batch.failed++;

    if (this.batch.pending.size > 0) return;

    const { saved, failed } = this.batch;

    this.batch = null;
    this.savingAll.set(false);
    this.snackBar.open(
      failed
        ? `Збережено: ${saved}. Не збережено: ${failed} — перевірте підсвічені поля`
        : `Збережено варіацій: ${saved}`,
      'OK',
      { duration: failed ? 6000 : 3000 },
    );
  }

  onVariationDirtyChange(variationId: number, dirty: boolean): void {
    this.dirtyIds.update(set => {
      const next = new Set(set);

      if (dirty) next.add(variationId);
      else next.delete(variationId);

      return next;
    });
  }

  readonly filteredVariations = computed(() => {
    const filters = this.selectedFilters();
    const active = Object.entries(filters).filter(([, v]) => v.length > 0);

    if (active.length === 0) return this.variations();

    return this.variations().filter(variation =>
      active.every(([attrName, selectedValues]) =>
        variation.attributes.some(
          a => a.name === attrName && selectedValues.includes(a.option),
        ),
      ),
    );
  });

  readonly hasActiveFilters = computed(() =>
    Object.values(this.selectedFilters()).some(v => v.length > 0),
  );

  selectedIds = new Set<number>();
  showManualVariation = signal(false);
  selectedOptions = signal<Record<string, string>>({});

  get activeAttributes(): AttributeValue[] {
    return this.attributes.filter(attribute => attribute.options.length > 0);
  }

  setFilter(attrName: string, value: string[]): void {
    this.selectedFilters.update(current => ({ ...current, [attrName]: value }));
  }

  clearFilters(): void {
    this.selectedFilters.set({});
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['productId']?.currentValue) {
      this.loadVariations();
    }
  }

  onGenerateClick(): void {
    if (this.hasUnsavedAttributes) {
      this.saveAndGenerate.emit();

      return;
    }

    this.generateVariations();
  }

  generateVariations(): void {
    const active = this.activeAttributes;

    if (active.length === 0) return;

    const combinations = cartesianProduct(
      active.map(attribute => attribute.options),
    );
    const existing = this.variations();
    const existingKeys = new Set(existing.map(v => optionKey(v.attributes)));
    const toCreate = combinations
      .map(combo => {
        const attrs = combo.map((option, index) => ({
          name: active[index].name,
          option,
        }));

        if (existingKeys.has(optionKey(attrs))) return null;

        const label = attrs
          .map(a => this.getOptionLabel(a.name, a.option))
          .join(' / ');

        return {
          label,
          request: this.variationsService.createVariation(this.productId, {
            attributes: attrs,
            sku: this.createVariationSku(attrs),
            regular_price: '0',
            stock_quantity: 0,
            manage_stock: true,
            status: 'publish',
            weight: '',
            box_qty: this.getBoxQtyForAttrs(attrs),
          }),
        };
      })
      .filter(
        (
          item,
        ): item is {
          label: string;
          request: ReturnType<VariationsService['createVariation']>;
        } => item !== null,
      );

    if (toCreate.length === 0) return;

    const failedLabels: string[] = [];

    this.saving.set(true);
    forkJoin(
      toCreate.map(({ label, request }) =>
        request.pipe(
          catchError(() => {
            failedLabels.push(label);

            return of(null);
          }),
        ),
      ),
    )
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: results => {
          const created = results.filter(
            (v): v is ProductVariation => v !== null,
          );

          this.variations.update(current => [...current, ...created]);
          this.variationsChange.emit(this.variations());

          if (failedLabels.length > 0) {
            const msg =
              failedLabels.length === 1
                ? `Не вдалось створити: ${failedLabels[0]}`
                : `Не вдалось створити ${failedLabels.length} варіацій:\n${failedLabels.join(', ')}`;

            this.snackBar.open(msg, 'OK', { duration: 6000 });
          }
        },
      });
  }

  onAddVariationClick(): void {
    if (this.hasUnsavedAttributes) {
      this.saveAndAdd.emit();

      return;
    }

    this.openAddVariation();
  }

  openAddVariation(): void {
    const active = this.activeAttributes;

    if (active.length === 0) {
      this.addEmptyVariation();

      return;
    }

    this.selectedOptions.set(
      Object.fromEntries(
        active.map(attribute => [attribute.name, attribute.options[0] ?? '']),
      ),
    );
    this.showManualVariation.set(true);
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

  getConfiguredOptions(attrName: string): SelectOption[] {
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

  getManualOptions(attribute: AttributeValue): SelectOption[] {
    const selectedValues = new Set(attribute.options);

    return this.getConfiguredOptions(attribute.name).filter(option =>
      selectedValues.has(option.value),
    );
  }

  addEmptyVariation(): void {
    this.saving.set(true);
    this.variationsService
      .createVariation(this.productId, {
        attributes: [],
        sku: this.createVariationSku([]),
        regular_price: '0',
        stock_quantity: 0,
        manage_stock: true,
        status: 'publish',
        weight: '',
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: variation => {
          this.variations.update(current => [...current, variation]);
          this.variationsChange.emit(this.variations());
        },
      });
  }

  updateSelectedOption(name: string, option: string): void {
    this.selectedOptions.set({
      ...this.selectedOptions(),
      [name]: option,
    });
  }

  cancelManualVariation(): void {
    this.selectedOptions.set({});
    this.showManualVariation.set(false);
  }

  canCreateManualVariation(): boolean {
    return (
      this.activeAttributes.length > 0 &&
      this.activeAttributes.every(
        attribute => !!this.selectedOptions()[attribute.name],
      )
    );
  }

  readonly duplicateError = signal(false);

  createManualVariation(): void {
    if (!this.canCreateManualVariation()) {
      return;
    }

    const attrs = this.activeAttributes.map(attribute => ({
      name: attribute.name,
      option: this.selectedOptions()[attribute.name],
    }));

    const existingKeys = new Set(
      this.variations().map(v => optionKey(v.attributes)),
    );

    if (existingKeys.has(optionKey(attrs))) {
      this.duplicateError.set(true);
      setTimeout(() => this.duplicateError.set(false), 3000);

      return;
    }

    this.saving.set(true);
    this.variationsService
      .createVariation(this.productId, {
        attributes: attrs,
        sku: this.createVariationSku(attrs),
        regular_price: '0',
        stock_quantity: 0,
        manage_stock: true,
        status: 'publish',
        weight: '',
        box_qty: this.getBoxQtyForAttrs(attrs),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: variation => {
          this.variations.update(current => [...current, variation]);
          this.variationsChange.emit(this.variations());
          this.selectedOptions.set({});
          this.showManualVariation.set(false);
        },
      });
  }

  onVariationSave(event: VariationSaveEvent): void {
    this.variationsService
      .updateVariation(this.productId, event.variationId, event.variation)
      .subscribe({
        next: updatedVariation => {
          this.variations.update(current =>
            current.map(variation =>
              variation.id === updatedVariation.id
                ? updatedVariation
                : variation,
            ),
          );
          event.done?.({ ok: true, variation: updatedVariation });
          this.settleBatch(event.variationId, true);
        },
        error: err => {
          const tierError = parseInvalidPriceTiers(err);
          const inBatch = this.isInBatch(event.variationId);

          event.done?.(
            tierError
              ? {
                  ok: false,
                  field: tierError.field,
                  message: tierError.message,
                }
              : { ok: false },
          );

          if (inBatch) {
            this.settleBatch(event.variationId, false);

            return;
          }

          this.snackBar.open(
            tierError?.message ??
              apiErrorMessage(err, 'Не вдалося зберегти варіацію'),
            'OK',
            { duration: 6000 },
          );
        },
      });
  }

  onVariationDelete(variationId: number): void {
    this.variationsService
      .deleteVariation(this.productId, variationId)
      .subscribe({
        next: () => {
          this.variations.update(current =>
            current.filter(variation => variation.id !== variationId),
          );
          this.selectedIds.delete(variationId);
          this.variationsChange.emit(this.variations());
        },
      });
  }

  toggleSelect(id: number, checked: boolean): void {
    if (checked) {
      this.selectedIds.add(id);
    } else {
      this.selectedIds.delete(id);
    }
  }

  toggleAll(event: MatCheckboxChange): void {
    if (event.checked) {
      this.variations().forEach(variation =>
        this.selectedIds.add(variation.id),
      );
    } else {
      this.selectedIds.clear();
    }
  }

  isAllSelected(): boolean {
    return (
      this.variations().length > 0 &&
      this.variations().every(variation => this.selectedIds.has(variation.id))
    );
  }

  enableAll(): void {
    this.bulkUpdateStatus('publish');
  }

  disableAll(): void {
    this.bulkUpdateStatus('private');
  }

  disableSelected(): void {
    const selectedIds = Array.from(this.selectedIds);

    if (selectedIds.length === 0) {
      return;
    }

    this.saving.set(true);
    forkJoin(
      selectedIds.map(id =>
        this.variationsService.updateVariation(this.productId, id, {
          status: 'private',
        }),
      ),
    )
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: updatedVariations => {
          this.applyUpdatedVariations(updatedVariations);
          this.selectedIds.clear();
        },
      });
  }

  manualSku(): string {
    const attrs = this.activeAttributes.map(attribute => ({
      name: attribute.name,
      option: this.selectedOptions()[attribute.name],
    }));

    return this.createVariationSku(attrs);
  }

  trackById(_: number, variation: ProductVariation): number {
    return variation.id;
  }

  private bulkUpdateStatus(status: 'publish' | 'private'): void {
    const currentVariations = this.variations();

    if (currentVariations.length === 0) {
      return;
    }

    this.saving.set(true);
    forkJoin(
      currentVariations.map(variation =>
        this.variationsService.updateVariation(this.productId, variation.id, {
          status,
        }),
      ),
    )
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: updatedVariations => {
          this.applyUpdatedVariations(updatedVariations);
        },
      });
  }

  private loadVariations(): void {
    this.loading.set(true);
    this.variationsService
      .getCrmVariations(this.productId)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: variations => {
          this.variations.set(variations);
          this.selectedIds.clear();
          this.variationsChange.emit(variations);
        },
        error: () => {
          this.variations.set([]);
          this.selectedIds.clear();
        },
      });
  }

  private applyUpdatedVariations(updatedVariations: ProductVariation[]): void {
    const updatedMap = new Map(
      updatedVariations.map(variation => [variation.id, variation]),
    );

    this.variations.update(current =>
      current.map(variation => updatedMap.get(variation.id) ?? variation),
    );
  }

  private getBoxQtyForAttrs(attrs: { name: string; option: string }[]): number {
    const weightAttr = attrs.find(a => a.name === 'Вага');

    if (!weightAttr) return 1;

    return (
      this.simpleAttributes['weight']?.find(w => w.slug === weightAttr.option)
        ?.box_qty ?? 1
    );
  }

  private createVariationSku(
    attrs: { name: string; option: string }[],
  ): string {
    const attrPart = attrs
      .map(attribute => attribute.option.trim())
      .filter(Boolean)
      .join('-');

    const base =
      [this.skuPrefix, attrPart]
        .filter(Boolean)
        .join('-')
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^\u0000-\u007F\p{L}\p{N}-]+/gu, '') || 'variation';

    const existingSkus = new Set(
      this.variations()
        .map(variation => variation.sku)
        .filter((sku): sku is string => !!sku),
    );

    let candidate = base;
    let suffix = 1;

    while (existingSkus.has(candidate)) {
      candidate = `${base}-${suffix++}`;
    }

    return candidate;
  }
}
