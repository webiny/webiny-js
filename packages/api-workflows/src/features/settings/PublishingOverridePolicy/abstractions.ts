import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WorkflowSettingsPersistenceError } from "~/domain/settings/errors.js";

export interface CanForcePublishParams {
    /** The app and the target, for example `cms.article` or `wb.page`. */
    namespace: string;
    userId: string;
}

export interface IPublishingOverridePolicy {
    canForcePublish(
        params: CanForcePublishParams
    ): Promise<Result<boolean, WorkflowSettingsPersistenceError>>;
}

/**
 * Whether a user may force publish a namespace: the tenant-wide list names the user for that app
 * and target. Reads no identity (D5, D132); the caller passes the user. A failed settings read
 * fails, so the caller stays closed.
 */
export const PublishingOverridePolicy = createAbstraction<IPublishingOverridePolicy>(
    "PublishingOverridePolicy"
);

export namespace PublishingOverridePolicy {
    export type Interface = IPublishingOverridePolicy;
    export type Params = CanForcePublishParams;
    export type Return = Promise<Result<boolean, WorkflowSettingsPersistenceError>>;
}
