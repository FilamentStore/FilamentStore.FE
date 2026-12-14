import { FormGroup } from '@angular/forms';

export interface UsageTrackedValue {
  usageCount?: number;
}

export interface AttributeEditState {
  oldSlug: string;
  form: FormGroup;
}

export interface AttrBlockDialogData {
  message: string;
  labels: string[];
}
