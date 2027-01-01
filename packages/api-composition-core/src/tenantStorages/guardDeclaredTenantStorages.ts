import type { Container } from "@webiny/di";
import { RequestContainer } from "@webiny/api-kernel-core";
import {
    GlobalKeyValueStore,
    KeyNotFoundError
} from "@webiny/api-core/features/keyValueStore/index.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { DeclaredTenantStorages } from "./DeclaredTenantStorages.js";
import type { DeclaredTenantStoragesRecord } from "./DeclaredTenantStorages.js";
import { TenantStorageRemovedError } from "./TenantStorageRemovedError.js";

/** Where the declared storages are recorded: root's global key-value store. */
export const DECLARED_TENANT_STORAGES_KEY = "TenantStorages/Declared";

export interface GuardDeclaredTenantStoragesParams {
    /** The root container, with every root registration done. */
    root: Container;
    /** Registers a request's services in a fresh child of the root. */
    registerRequest: (container: Container) => Promise<void>;
}

/**
 * The guard against removing a storage tenants may still run on, for a hosting type without the
 * outputs of an AWS stack to compare the config with. It records the extra storages the API was
 * started with (`id`, `retired`) in root's global key-value store, and at the next start refuses to
 * start when one that wasn't retired is gone. One read each time it runs, and a write when the
 * storages changed.
 *
 * It runs once every root registration is done, in a request container built for it, in root's
 * scope: the record is root's data, on the default storage.
 */
export async function guardDeclaredTenantStorages(
    params: GuardDeclaredTenantStoragesParams
): Promise<void> {
    const { root } = params;
    const [storages] = root.resolveAll(TenantStorages);
    const declared = DeclaredTenantStorages.from(storages?.list() ?? []);

    const request = root.createChildContainer();
    request.registerInstance(RequestContainer, request);
    await params.registerRequest(request);

    await request.resolve(TenantScopes).withRootTenant(async scope => {
        const store = scope.resolve(GlobalKeyValueStore);
        const result = await store.get<DeclaredTenantStoragesRecord>(DECLARED_TENANT_STORAGES_KEY);
        if (result.isFail() && !(result.error instanceof KeyNotFoundError)) {
            throw result.error;
        }
        const recorded = DeclaredTenantStorages.fromRecord(result.isOk() ? result.value : null);

        const removed = declared.removedSince(recorded);
        if (removed.length > 0) {
            throw new TenantStorageRemovedError(removed);
        }
        if (declared.equals(recorded)) {
            return;
        }
        const written = await store.set(DECLARED_TENANT_STORAGES_KEY, declared.toRecord());
        if (written.isFail()) {
            throw written.error;
        }
    });
}
