import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import type { ReviewFieldLabels } from "@webiny/workflows/admin/review/presentation/reviewDetails/abstractions.js";

export class ModelFieldLabels {
    static from(model: CmsModel): ReviewFieldLabels {
        const labels: ReviewFieldLabels = {};
        for (const field of model.fields ?? []) {
            labels[field.fieldId] = field.label;
        }
        return labels;
    }
}
