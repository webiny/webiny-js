import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import type { ReviewFieldLabels } from "@webiny/workflows/admin/review/presentation/reviewDetails/abstractions.js";

export class ModelFieldLabels {
    // Field id → label of the model, so Review details names the fields of AI issues as the form does.
    static from(model: CmsModel): ReviewFieldLabels {
        const labels: ReviewFieldLabels = {};
        for (const field of model.fields ?? []) {
            labels[field.fieldId] = field.label;
        }
        return labels;
    }
}
