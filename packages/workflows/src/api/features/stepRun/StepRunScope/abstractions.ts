import { createAbstraction } from "@webiny/feature/api";

export interface IStepRunScope {
    run<T>(fn: () => Promise<T>): Promise<T>;
    isActive(): boolean;
}

export const StepRunScope = createAbstraction<IStepRunScope>("Workflows/StepRunScope");

export namespace StepRunScope {
    export type Interface = IStepRunScope;
}
