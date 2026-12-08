import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WorkflowPublishingOverride } from "~/domain/settings/types.js";
import type { WorkflowSettingsPersistenceError } from "~/domain/settings/errors.js";

export interface IGetMyPublishingOverridesUseCase {
    execute(): Promise<Result<WorkflowPublishingOverride[], WorkflowSettingsPersistenceError>>;
}

/**
 * The caller's own rows of the force publish list, for the editor to show the action. Needs no
 * workflows permission (D78, D133). An anonymous identity and a non-`admin` identity, such as an
 * API key whose id collides with a user's, get none.
 */
export const GetMyPublishingOverridesUseCase = createAbstraction<IGetMyPublishingOverridesUseCase>(
    "GetMyPublishingOverridesUseCase"
);

export namespace GetMyPublishingOverridesUseCase {
    export type Interface = IGetMyPublishingOverridesUseCase;
    export type Error = WorkflowSettingsPersistenceError;
    export type Return = Promise<
        Result<WorkflowPublishingOverride[], WorkflowSettingsPersistenceError>
    >;
}
