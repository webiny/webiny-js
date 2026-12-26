// Deep import: the package root pulls in all of api-core.
import {
    DuplicateTenantStorageIdError,
    MultipleDefaultTenantStoragesError,
    NoDefaultTenantStorageError
} from "@webiny/api-core/features/tenancy/TenantStorages/errors.js";
import type { SqlStorage } from "./types.js";

export interface SqlStoragesParams {
    /** The project's main storage. Left out when one of `storages` is the default one. */
    storage?: SqlStorage;
    /** The tenant storages. */
    storages?: SqlStorage[];
}

/**
 * Every storage of a deploy whose storages are all SQL ones. Exactly one is the default, and each
 * has an id of its own: a mix-up would put root or a tenant on the wrong database, so it stops the
 * API before any storage registers.
 */
export class SqlStorages {
    private constructor(
        private readonly defaultStorage: SqlStorage,
        private readonly others: SqlStorage[]
    ) {}

    static from({ storage, storages = [] }: SqlStoragesParams): SqlStorages {
        const all = storage ? [storage, ...storages] : storages;

        const seen = new Set<string>();
        for (const { id } of all) {
            if (seen.has(id)) {
                throw new DuplicateTenantStorageIdError(id);
            }
            seen.add(id);
        }

        const [defaultStorage, ...moreDefaults] = all.filter(item => item.isDefault);
        if (!defaultStorage) {
            throw new NoDefaultTenantStorageError();
        }
        if (moreDefaults.length) {
            throw new MultipleDefaultTenantStoragesError(
                [defaultStorage, ...moreDefaults].map(item => item.id)
            );
        }
        return new SqlStorages(
            defaultStorage,
            all.filter(item => item !== defaultStorage)
        );
    }

    getDefault(): SqlStorage {
        return this.defaultStorage;
    }

    getOthers(): SqlStorage[] {
        return this.others;
    }

    /** The default storage first: the root's connection is there before any other storage registers. */
    inRegistrationOrder(): SqlStorage[] {
        return [this.defaultStorage, ...this.others];
    }
}
