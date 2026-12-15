import { createAbstraction } from "@webiny/feature/admin";
import type { IWorkflowEditorAppGateway } from "./IWorkflowEditorAppGateway.js";

export const WorkflowEditorAppGateway = createAbstraction<IWorkflowEditorAppGateway>(
    "Workflows/WorkflowEditorAppGateway"
);

export namespace WorkflowEditorAppGateway {
    export type Interface = IWorkflowEditorAppGateway;
}
