import { createAbstraction } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";

export interface IWorkflowModelProvider {
    get(): Promise<CmsModel>;
}

export const WorkflowModelProvider =
    createAbstraction<IWorkflowModelProvider>("WorkflowModelProvider");

export namespace WorkflowModelProvider {
    export type Interface = IWorkflowModelProvider;
}
