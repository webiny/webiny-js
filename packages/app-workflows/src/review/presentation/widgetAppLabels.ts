import type { WorkflowAppKind } from "~/domain/WorkflowAppKind.js";

// The display name of each app, e.g. next to a content type (D2: never "Headless CMS").
export const WIDGET_APP_LABELS: Record<WorkflowAppKind, string> = {
    cms: "CMS",
    wb: "Website Builder"
};

const isWorkflowAppKind = (value: string): value is WorkflowAppKind => {
    return Object.keys(WIDGET_APP_LABELS).includes(value);
};

// The app label of a namespace from its prefix (`cms.article`, `wb.page`); empty for an unknown app.
export const getNamespaceAppLabel = (namespace: string): string => {
    const [prefix] = namespace.split(".");
    if (!isWorkflowAppKind(prefix)) {
        return "";
    }
    return WIDGET_APP_LABELS[prefix];
};
