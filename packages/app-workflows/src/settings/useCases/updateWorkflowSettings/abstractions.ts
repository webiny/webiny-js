import { createAbstraction } from "@webiny/feature/admin";
import type { WorkflowSettings } from "~/settings/domain/types.js";
import type { WorkflowSettingsUpdate } from "~/settings/domain/types.js";

/*
 * Replaces each list of the tenant's workflow settings the params carry (a list left out stays) and returns the record as saved
 * (D106, A108). Throws a `GraphQLOperationError` for a server error and the transport `Error` as
 * is (R360).
 */
export interface IUpdateWorkflowSettingsUseCase {
    execute(params: WorkflowSettingsUpdate): Promise<WorkflowSettings>;
}

export const UpdateWorkflowSettingsUseCase = createAbstraction<IUpdateWorkflowSettingsUseCase>(
    "Workflows/UpdateWorkflowSettingsUseCase"
);

export namespace UpdateWorkflowSettingsUseCase {
    export type Interface = IUpdateWorkflowSettingsUseCase;
    export type Params = WorkflowSettingsUpdate;
}
