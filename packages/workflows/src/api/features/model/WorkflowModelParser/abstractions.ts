import { createAbstraction } from "@webiny/feature/api";

export interface ParsedWorkflowModel {
    app: string;
    modelId: string;
}

export interface IWorkflowModelParser {
    parse(model: string): ParsedWorkflowModel | null;
}

export const WorkflowModelParser = createAbstraction<IWorkflowModelParser>("WorkflowModelParser");

export namespace WorkflowModelParser {
    export type Interface = IWorkflowModelParser;
    export type Parsed = ParsedWorkflowModel;
}
