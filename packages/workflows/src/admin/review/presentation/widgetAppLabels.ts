import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";

// The display name of each app, e.g. next to a content type (D2: never "Headless CMS").
export const WIDGET_APP_LABELS: Record<WorkflowAppKind, string> = {
    cms: "CMS",
    wb: "Website Builder"
};
