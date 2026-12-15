import { createAbstraction } from "@webiny/feature/api";
import type { WorkflowAiTool } from "~/api/features/aiTools/WorkflowAiTool/abstractions.js";

export interface IWorkflowAiToolRegistryService {
    get(name: string): WorkflowAiTool.Interface | null;
    list(): WorkflowAiTool.Interface[];
}

export const WorkflowAiToolRegistryService = createAbstraction<IWorkflowAiToolRegistryService>(
    "WorkflowAiToolRegistryService"
);

export namespace WorkflowAiToolRegistryService {
    export type Interface = IWorkflowAiToolRegistryService;
}
