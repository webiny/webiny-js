import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IWorkflowConfigGateway } from "./IWorkflowConfigGateway.js";

export const WorkflowConfigGateway = createAbstraction<IWorkflowConfigGateway>(
    "Workflows/WorkflowConfigGateway"
);

export namespace WorkflowConfigGateway {
    export type Interface = IWorkflowConfigGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
}
