import { createAbstraction } from "@webiny/feature/admin";

export type BoundWorkflowStatus = "loading" | "failed" | "bound" | "unbound";

export interface IBoundWorkflowViewModel {
    status: BoundWorkflowStatus;
}

export interface IBoundWorkflowPresenter {
    readonly vm: IBoundWorkflowViewModel;
    load(namespace: string): Promise<void>;
}

export const BoundWorkflowPresenter = createAbstraction<IBoundWorkflowPresenter>(
    "Workflows/BoundWorkflowPresenter"
);

export namespace BoundWorkflowPresenter {
    export type Interface = IBoundWorkflowPresenter;
    export type ViewModel = IBoundWorkflowViewModel;
    export type Status = BoundWorkflowStatus;
}
