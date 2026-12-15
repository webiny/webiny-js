import { createAbstraction } from "@webiny/feature/api";

export interface IWorkflowBypassService {
    run<T>(callback: () => Promise<T>): Promise<T>;
    isActive(): boolean;
}

export const WorkflowBypassService =
    createAbstraction<IWorkflowBypassService>("WorkflowBypassService");

export namespace WorkflowBypassService {
    export type Interface = IWorkflowBypassService;
}
