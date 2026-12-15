import { createAbstraction } from "@webiny/feature/admin";

export interface IWorkflowEditorToasts {
    success(title: string): void;
    error(title: string): void;
    info(title: string): void;
}

export const WorkflowEditorToasts = createAbstraction<IWorkflowEditorToasts>(
    "Workflows/WorkflowEditorToasts"
);

export namespace WorkflowEditorToasts {
    export type Interface = IWorkflowEditorToasts;
}
