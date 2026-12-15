import { createAbstraction } from "@webiny/feature/api";

export interface IWorkflowModelsBindingCheck {
    check(namespaces: string[]): Promise<void>;
}

export const WorkflowModelsBindingCheck = createAbstraction<IWorkflowModelsBindingCheck>(
    "WorkflowModelsBindingCheck"
);

export namespace WorkflowModelsBindingCheck {
    export type Interface = IWorkflowModelsBindingCheck;
}
