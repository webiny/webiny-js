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

/** Where the declared storages are recorded: root's global key-value store. */
export const DECLARED_TENANT_STORAGES_KEY = "TenantStorages/Declared";

/**
 * A storage that was declared, and not retired, when the server last started, and is declared no
 * more. Tenants may still run on it, and they would stop working: retire it first, so it's no longer
 * offered for new tenants, move its tenants off, then remove it.
 */
export class TenantStorageRemovedError extends Error {
    public readonly storages: string[];

    constructor(storages: string[]) {
        const names = storages.map(id => `\`${id}\``).join(", ");
        const one = storages.length === 1;
        super(
            [
                `${one ? "Storage" : "Storages"} ${names} ${one ? "was" : "were"} removed but not retired.`,
                `Tenants may still run on ${one ? "it" : "them"}. Declare ${one ? "it" : "them"} again with \`retired\` set,`,
                `start the server once, and remove ${one ? "it" : "them"} only once no tenant runs there.`
            ].join(" ")
        );
        this.name = "TenantStorageRemovedError";
        this.storages = storages;
    }
}

export interface GuardDeclaredTenantStoragesParams {
    /** The root container, with every root registration done. */
    root: Container;
    /** Registers a request's services in a fresh child of the root. */
    registerRequest: (container: Container) => Promise<void>;
}

/**
 * The standalone server's guard against removing a storage tenants may still run on. A deploy on
 * AWS compares the config with the stack's outputs before Pulumi runs; a standalone server has no
 * outputs, so it records the extra storages it was started with (`id`, `retired`) in root's global
 * key-value store, and at the next start refuses to start when one that wasn't retired is gone.
 * One read at every start, and a write when the storages changed.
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
