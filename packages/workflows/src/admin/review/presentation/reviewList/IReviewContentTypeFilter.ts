import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { PickerOptionIcon } from "~/admin/components/picker/PickerOptionIcon.js";

export interface ReviewContentTypeOption {
    label: string;
    value: string;
    app: WorkflowAppKind;
    icon: PickerOptionIcon;
}

export interface IReviewContentTypeFilter {
    options: ReviewContentTypeOption[];
}
