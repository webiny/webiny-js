import { createAbstraction } from "@webiny/feature/admin";

/*
 * The caller's own publishing overrides, loaded once. `canForcePublish` is false until the load
 * settles and after a failed load (nobody gains the right by an error).
 */
export interface IPublishingOverridesRepository {
    // Loads once and shares the request in flight. Never rejects; a failed load retries on the next call.
    load(): Promise<void>;
    // Drops the loaded rows' "loaded" state so the next `load()` fetches them again; the rows stay until then.
    reset(): void;
    canForcePublish(namespace: string): boolean;
}

export const PublishingOverridesRepository = createAbstraction<IPublishingOverridesRepository>(
    "Workflows/PublishingOverridesRepository"
);

export namespace PublishingOverridesRepository {
    export type Interface = IPublishingOverridesRepository;
}
