import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import { WIDGET_APP_LABELS } from "~/admin/review/presentation/widgetAppLabels.js";

export class ReviewNamespace {
    private constructor(private readonly value: string) {}

    static create(value: string): ReviewNamespace {
        return new ReviewNamespace(value);
    }

    // The app label of a namespace from its prefix (`cms.article`, `wb.page`); empty for an unknown app.
    get appLabel(): string {
        const [prefix] = this.value.split(".");
        if (!ReviewNamespace.isAppKind(prefix)) {
            return "";
        }
        return WIDGET_APP_LABELS[prefix];
    }

    private static isAppKind(value: string): value is WorkflowAppKind {
        return Object.keys(WIDGET_APP_LABELS).includes(value);
    }
}
