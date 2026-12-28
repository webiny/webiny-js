import type { Container } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { StorageVisitResult } from "@webiny/api-core/domain/tenancy/StorageVisitResult.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { KeyNotFoundError } from "@webiny/api-core/features/keyValueStore/index.js";
import { KeyValueConditionFailedError } from "@webiny/api-core/features/keyValueStore/index.js";
import { KeyValueStorageError } from "@webiny/api-core/features/keyValueStore/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";
import { GetTenantByIdUseCase } from "@webiny/api-core/features/tenancy/GetTenantById/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import type { TenantScope } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { TenantStorageVisitor } from "@webiny/api-core/features/tenancy/TenantStorageVisitor/index.js";
import { AdminUsersRepository } from "@webiny/api-core/features/users/shared/abstractions.js";
import { UserNotFoundError } from "@webiny/api-core/features/users/shared/errors.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { LoginDirectoryFeature } from "~/api/features/LoginDirectory/index.js";
import { ListTenantLoginsStorageOperation } from "~/api/storage/credentials/index.js";
import type { StorageCredential } from "~/api/storage/credentials/index.js";

interface StoredValue {
    value: unknown;
    collection?: string;
    expiresAt?: Date;
}

/* The tenant the use cases run in. */
export const CURRENT_TENANT = "current";
export const OTHER_TENANT = "other";

export interface InMemoryLoginDirectoryOptions {
    /* The credentials' table. */
    credentials: StorageCredential[];
    /* The current tenant's users. Every credential of a user that isn't one is another tenant's. */
    users?: AdminUser[];
    /* Fails every read and write of root's map. */
    isMapDown?: () => boolean;
    /* The storage with the existing logins can't be read. */
    isStorageDown?: () => boolean;
}

/*
 * The real login directory of one storage with two tenants: over root's map in memory, and with the
 * existing logins read from the given credentials.
 */
export const registerInMemoryLoginDirectory = (
    container: Container,
    { credentials, users, isMapDown, isStorageDown }: InMemoryLoginDirectoryOptions
) => {
    const map = new Map<string, StoredValue>();
    const tenantOf = (userId: string) => {
        const isCurrent = !users || users.some(user => user.id === userId);
        return isCurrent ? CURRENT_TENANT : OTHER_TENANT;
    };

    const read = (key: string): StoredValue | undefined => {
        const stored = map.get(key);
        const hasExpired = stored?.expiresAt && stored.expiresAt <= new Date();
        return hasExpired ? undefined : stored;
    };
    const holds = (key: string, condition?: { exists?: boolean; equals?: unknown }) => {
        const stored = read(key);
        if (condition?.exists !== undefined) {
            return condition.exists === Boolean(stored);
        }
        return condition?.equals === undefined || stored?.value === condition.equals;
    };
    const down = () => Result.fail(new KeyValueStorageError(new Error("The map is down.")));

    container.registerInstance(GlobalKeyValueStore, {
        get: async (key: string) => {
            if (isMapDown?.()) {
                return down();
            }
            const stored = read(key);
            return stored ? Result.ok(stored.value) : Result.fail(new KeyNotFoundError(key));
        },
        set: async (key, value, { condition, collection, expiresAt } = {}) => {
            if (isMapDown?.()) {
                return down();
            }
            if (!holds(key, condition)) {
                return Result.fail(new KeyValueConditionFailedError(key));
            }
            map.set(key, { value, collection, expiresAt });
            return Result.ok();
        },
        delete: async (key, { condition } = {}) => {
            if (isMapDown?.()) {
                return down();
            }
            if (!holds(key, condition)) {
                return Result.fail(new KeyValueConditionFailedError(key));
            }
            map.delete(key);
            return Result.ok();
        },
        list: async ({ collection }) => {
            if (isMapDown?.()) {
                return down();
            }
            const stored = [...map].filter(([, value]) => value.collection === collection);
            return Result.ok({
                items: stored.map(([key, { value }]) => ({ key, value })),
                cursor: null
            });
        }
    } as GlobalKeyValueStore.Interface);

    container.registerInstance(ListTenantLoginsStorageOperation, {
        execute: async () => {
            const logins = credentials.map(({ userId, email }) => {
                return { userId, email, tenant: tenantOf(userId) };
            });
            return { logins, next: null };
        }
    });

    const scope = {
        storage: "default",
        resolve: container.resolve.bind(container),
        resolveAll: container.resolveAll.bind(container)
    } as unknown as TenantScope.Interface;
    container.registerInstance(TenantStorageVisitor, {
        visit: async cb => {
            const results = new Map();
            const failures = new Map<string, Error>();
            try {
                if (isStorageDown?.()) {
                    throw new Error("The storage is down.");
                }
                results.set("default", await cb(scope, []));
            } catch (error) {
                failures.set("default", error as Error);
            }
            const storageIds = ["default"];
            return Result.ok(
                StorageVisitResult.create({ storageIds, results, failures, unplaced: [] })
            );
        }
    });
    container.registerInstance(TenantStorages, {
        list: () => [{ id: "default", isDefault: true }]
    } as unknown as TenantStorages.Interface);
    container.registerInstance(TenantContext, {
        getTenant: () => ({ id: CURRENT_TENANT })
    } as unknown as TenantContext.Interface);
    container.registerInstance(GetTenantByIdUseCase, {
        execute: async (id: string) => Result.ok({ id })
    } as unknown as GetTenantByIdUseCase.Interface);
    container.registerInstance(TenantScopes, {
        withTenant: async (_: unknown, cb: (scope: TenantScope.Interface) => unknown) => cb(scope),
        withRootTenant: async (cb: (scope: TenantScope.Interface) => unknown) => cb(scope)
    } as unknown as TenantScopes.Interface);
    container.registerInstance(AdminUsersRepository, {
        get: async ({ id }: { id: string }) => {
            const user = users?.find(user => user.id === id);
            return user ? Result.ok(user) : Result.fail(new UserNotFoundError(id));
        },
        getUserAcrossTenants: async ({ id }: { id: string }) => {
            return Result.ok([{ id, tenant: tenantOf(id) }]);
        }
    } as unknown as AdminUsersRepository.Interface);
    container.registerInstance(Logger, new NullLogger());

    LoginDirectoryFeature.register(container);

    return { map };
};
