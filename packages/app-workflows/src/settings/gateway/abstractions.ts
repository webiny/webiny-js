import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IWorkflowSettingsGateway } from "./IWorkflowSettingsGateway.js";

export const WorkflowSettingsGateway = createAbstraction<IWorkflowSettingsGateway>(
    "Workflows/WorkflowSettingsGateway"
);

export namespace WorkflowSettingsGateway {
    export type Interface = IWorkflowSettingsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
}
