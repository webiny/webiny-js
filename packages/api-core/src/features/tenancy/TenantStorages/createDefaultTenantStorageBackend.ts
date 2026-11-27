import type { Container } from "@webiny/di";
import { RequestStorage } from "~/features/requestStorage/abstractions.js";
import { DEFAULT_TENANT_STORAGE } from "./abstractions.js";
import type { TenantStorageBackend } from "./abstractions.js";

export interface CreateDefaultTenantStorageBackendParams {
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
        id: DEFAULT_TENANT_STORAGE,
        label: params.label ?? "Default",
        type: params.type ?? DEFAULT_TENANT_STORAGE,
        async registerScope(container: Container) {
            for (const storage of container.resolveAll(RequestStorage)) {
                await storage.register(container);
            }
        }
    };
};
