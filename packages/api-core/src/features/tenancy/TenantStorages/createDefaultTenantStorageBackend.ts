import type { Container } from "@webiny/di";
import { RequestStorage } from "~/features/requestStorage/abstractions.js";
import type { TenantStorageBackend } from "./abstractions.js";
import { TenantStorageId } from "./TenantStorageId.js";

export interface CreateDefaultTenantStorageBackendParams {
    /** The id of a tenant storage marked as the default one. Left out for a main storage. */
    id?: string;
    /** The default storage's family, e.g. `dynamodb`. */
    type?: string;
    label?: string;
}

/**
 * The default storage's backend: every `RequestStorage` the root holds, registered in the scope.
 * That's what every composition registers for its own storage. Without a `type`, it is the backend
 * used when the deploy names none.
 */
export const createDefaultTenantStorageBackend = (
    params: CreateDefaultTenantStorageBackendParams = {}
): TenantStorageBackend.Interface => {
    return {
        id: TenantStorageId.orMain(params.id).toString(),
        label: params.label ?? "Default",
        type: params.type ?? "default",
        isDefault: true,
        // Projects had a main storage, and no other, before a tenant's storage was recorded.
        holdsUnrecordedTenants: params.id === undefined,
        async registerScope(container: Container) {
            for (const storage of container.resolveAll(RequestStorage)) {
                await storage.register(container);
            }
        }
    };
};
