import { createAbstraction } from "@webiny/feature/api";
import type { WorkflowModelParser } from "~/api/features/model/WorkflowModelParser/abstractions.js";

export interface IWorkflowModelParserService {
    parse(model: string): WorkflowModelParser.Parsed | null;
}

export const WorkflowModelParserService = createAbstraction<IWorkflowModelParserService>(
    "WorkflowModelParserService"
);

export namespace WorkflowModelParserService {
    export type Interface = IWorkflowModelParserService;
}
