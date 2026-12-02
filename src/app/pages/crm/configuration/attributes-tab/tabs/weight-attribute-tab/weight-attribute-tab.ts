import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { SimpleAttributeOption } from '@app/models/config.models';
import { createAttributeSlug } from '@app/utils/slug.util';
import { getUsageLabel, isValueUsed } from '@utils/crm/attribute-usage.util';
import { WEIGHT_ATTRIBUTE_COLUMNS } from '@constants/crm/configuration.const';
import { AttributeEditState } from '@models/crm/configuration.models';

@Component({
  selector: 'app-weight-attribute-tab',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './weight-attribute-tab.html',
  styleUrl: './weight-attribute-tab.scss',
})
export class WeightAttributeTabComponent {
  private readonly slugKind = 'weight' as const;

  @Input() items: SimpleAttributeOption[] = [];
  @Input() saving = false;
  @Output() addValue = new EventEmitter<SimpleAttributeOption>();
  @Output() updateValue = new EventEmitter<{
    oldSlug: string;
    option: SimpleAttributeOption;
  }>();
  @Output() removeValue = new EventEmitter<string>();

  readonly columns = WEIGHT_ATTRIBUTE_COLUMNS;
  readonly showAddRow = signal(false);
  readonly addForm = new FormGroup({
    name: new FormControl('', [Validators.required]),
    slug: new FormControl('', [Validators.required]),
    box_qty: new FormControl<number | null>(null, [Validators.min(1)]),
  });
  readonly editing = signal<AttributeEditState | null>(null);
  readonly confirmDelete = signal<string | null>(null);

  values(): SimpleAttributeOption[] {
    return this.items;
  }

  toSlug(value: string): string {
    return createAttributeSlug(
      value,
      this.slugKind,
      this.items.map(item => item.slug),
    );
  }

  onAddNameInput(value: string): void {
    this.addForm.controls.slug.setValue(this.toSlug(value), {
      emitEvent: false,
    });
  }

  onEditNameInput(value: string, form: FormGroup): void {
    if (this.isUsedBySlug(this.editing()?.oldSlug ?? null)) {
      return;
    }

    form.controls['slug'].setValue(
      createAttributeSlug(
        value,
        this.slugKind,
        this.items.map(item => item.slug),
        this.editing()?.oldSlug ?? null,
      ),
      { emitEvent: false },
    );
  }

  openAdd(): void {
    this.showAddRow.set(true);
    this.addForm.reset({ name: '', slug: '', box_qty: null });
    this.editing.set(null);
    this.confirmDelete.set(null);
  }

  cancelAdd(): void {
    this.showAddRow.set(false);
    this.addForm.reset();
  }

  submitAdd(): void {
    if (this.addForm.invalid) return;
    const { name, slug, box_qty } = this.addForm.getRawValue();

    if (!name || !slug) return;

    this.addValue.emit({
      name,
      slug,
      box_qty: box_qty ?? undefined,
      usageCount: 0,
    });
    this.showAddRow.set(false);
    this.addForm.reset();
  }

  startEdit(opt: SimpleAttributeOption): void {
    const form = new FormGroup({
      name: new FormControl(opt.name, [Validators.required]),
      slug: new FormControl(opt.slug, [Validators.required]),
      box_qty: new FormControl<number | null>(opt.box_qty ?? null, [
        Validators.min(1),
      ]),
    });

    if (this.isUsed(opt)) {
      form.controls.slug.disable({ emitEvent: false });
    }

    this.editing.set({ oldSlug: opt.slug, form });
    this.showAddRow.set(false);
    this.confirmDelete.set(null);
  }

  cancelEdit(): void {
    this.editing.set(null);
  }

  submitEdit(): void {
    const editing = this.editing();

    if (!editing || editing.form.invalid) return;
    const { name, slug, box_qty } = editing.form.getRawValue();

    if (!name || !slug) return;

    const currentItem = this.items.find(item => item.slug === editing.oldSlug);

    this.updateValue.emit({
      oldSlug: editing.oldSlug,
      option: {
        name,
        slug,
        box_qty: box_qty ?? undefined,
        usageCount: currentItem?.usageCount,
      },
    });
    this.editing.set(null);
  }

  isEditing(slug: string): boolean {
    return this.editing()?.oldSlug === slug;
  }

  askDelete(slug: string): void {
    if (this.isUsedBySlug(slug)) {
      return;
    }

    this.confirmDelete.set(slug);
    this.editing.set(null);
  }

  confirmDeleteAction(): void {
    const slug = this.confirmDelete();

    if (!slug) return;
    this.removeValue.emit(slug);
    this.confirmDelete.set(null);
  }

  cancelDelete(): void {
    this.confirmDelete.set(null);
  }

  isConfirmingDelete(slug: string): boolean {
    return this.confirmDelete() === slug;
  }

  isUsed(item: SimpleAttributeOption): boolean {
    return isValueUsed(item);
  }

  isUsedBySlug(slug: string | null): boolean {
    if (!slug) {
      return false;
    }

    return this.items.some(item => item.slug === slug && this.isUsed(item));
  }

  usageLabel(usageCount?: number): string {
    return getUsageLabel(usageCount ?? 0);
  }

  deleteTooltip(item: SimpleAttributeOption): string {
    return this.isUsed(item)
      ? `Значення використовується: ${this.usageLabel(item.usageCount)}`
      : 'Видалити';
  }

  slugEditHint(item: SimpleAttributeOption): string {
    return this.isUsed(item)
      ? `Слаг заблоковано: ${this.usageLabel(item.usageCount)}`
      : 'Системна назва';
  }
}
