import type { Container } from "@webiny/di";
import { RequestContainer } from "@webiny/api-kernel-core";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { KeyNotFoundError } from "@webiny/api-core/features/keyValueStore/index.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";

/** Where the declared storages are recorded: root's global key-value store. */
export const DECLARED_TENANT_STORAGES_KEY = "TenantStorages/Declared";

/** An extra storage, as the server records it at start. */
export interface DeclaredTenantStorage {
    id: string;
    retired: boolean;
}

interface DeclaredTenantStoragesRecord {
    storages: DeclaredTenantStorage[];
}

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

/** The recorded storages that weren't retired and are declared no more. */
export const findRemovedTenantStorages = (
    recorded: DeclaredTenantStorage[],
    declared: DeclaredTenantStorage[]
): string[] => {
    const declaredIds = new Set(declared.map(storage => storage.id));
    return recorded
        .filter(storage => !storage.retired && !declaredIds.has(storage.id))
        .map(storage => storage.id);
};

const sameStorages = (a: DeclaredTenantStorage[], b: DeclaredTenantStorage[]): boolean => {
    const key = (storages: DeclaredTenantStorage[]) => {
        return JSON.stringify(
            [...storages].sort((x, y) => x.id.localeCompare(y.id)).map(s => [s.id, s.retired])
        );
    };
    return key(a) === key(b);
};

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
    const declared: DeclaredTenantStorage[] = (storages?.list() ?? [])
        .filter(storage => !storage.isDefault)
        .map(storage => ({ id: storage.id, retired: storage.retired }));

    const request = root.createChildContainer();
    request.registerInstance(RequestContainer, request);
    await params.registerRequest(request);

    await request.resolve(TenantScopes).withRootTenant(async scope => {
        const store = scope.resolve(GlobalKeyValueStore);
        const result = await store.get<DeclaredTenantStoragesRecord>(DECLARED_TENANT_STORAGES_KEY);
        let recorded: DeclaredTenantStorage[] = [];
        if (result.isOk()) {
            recorded = result.value?.storages ?? [];
        } else if (!(result.error instanceof KeyNotFoundError)) {
            throw result.error;
        }

        const removed = findRemovedTenantStorages(recorded, declared);
        if (removed.length > 0) {
            throw new TenantStorageRemovedError(removed);
        }
        if (sameStorages(recorded, declared)) {
            return;
        }
        const record: DeclaredTenantStoragesRecord = { storages: declared };
        const written = await store.set(DECLARED_TENANT_STORAGES_KEY, record);
        if (written.isFail()) {
            throw written.error;
        }
    });
}
