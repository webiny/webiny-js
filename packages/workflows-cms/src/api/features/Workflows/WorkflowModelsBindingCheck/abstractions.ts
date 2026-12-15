import { createAbstraction } from "@webiny/feature/api";

export interface IWorkflowModelsBindingCheck {
    /**
     * Throws `WorkflowValidationError` for the first CMS namespace that is not an existing,
     * public, publishable model the caller can read. Namespaces of other apps are skipped.
     */
    check(namespaces: string[]): Promise<void>;
}

export const WorkflowModelsBindingCheck = createAbstraction<IWorkflowModelsBindingCheck>(
    "WorkflowModelsBindingCheck"
);

export namespace WorkflowModelsBindingCheck {
    export type Interface = IWorkflowModelsBindingCheck;
}
