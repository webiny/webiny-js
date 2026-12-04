import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface IPublishingOverridesRepositoryErrors {
    gateway: GatewayError;
}

type RepositoryError =
    IPublishingOverridesRepositoryErrors[keyof IPublishingOverridesRepositoryErrors];

/*
 * The caller's own publishing overrides, loaded once. `canForcePublish` is false until the load
 * settles and after a failed load (nobody gains the right by an error).
 */
export interface IPublishingOverridesRepository {
    /*
     * Loads once and shares the request in flight. A failed load is the failed `Result` (the
     * gateway's error, unchanged); it leaves no rows and retries on the next call.
     */
    load(): Promise<Result<void, RepositoryError>>;
    // Drops the loaded rows' "loaded" state so the next `load()` fetches them again; the rows stay until then.
    reset(): void;
    canForcePublish(namespace: string): boolean;
}

export const PublishingOverridesRepository = createAbstraction<IPublishingOverridesRepository>(
    "Workflows/PublishingOverridesRepository"
);

export namespace PublishingOverridesRepository {
    export type Interface = IPublishingOverridesRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}
