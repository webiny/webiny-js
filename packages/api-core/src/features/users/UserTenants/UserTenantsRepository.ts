import { Result } from "@webiny/feature/api";
import { UserTenants } from "~/domain/users/UserTenants.js";
import type { UserTenantsRecord } from "~/domain/users/UserTenants.js";
import { UserTenantsKeys } from "~/domain/users/UserTenantsKeys.js";
import { GlobalKeyValueStore } from "~/features/keyValueStore/abstractions.js";
import { KeyValueConditionFailedError } from "~/features/keyValueStore/errors.js";
import { UserStorageError } from "~/features/users/shared/errors.js";
import { UserTenantsRepository as Abstraction } from "./abstractions.js";

const CONCURRENT_WRITES = 5;

/*
 * How long a removed tenant is remembered. A lookup that read the user's record before it was deleted
 * writes to the map within this time.
 */
const REMOVED_FOR_MS = 10 * 60_000;

class UserTenantsRepositoryImpl implements Abstraction.Interface {
    public constructor(private readonly store: GlobalKeyValueStore.Interface) {}

    public async get(userId: string): Promise<Result<UserTenants, Abstraction.Error>> {
        const { collection } = UserTenantsKeys.of(userId);
        const records: UserTenantsRecord[] = [];
        let cursor: string | undefined;
        do {
            const page = await this.store.list<UserTenantsRecord>({ collection, cursor });
            if (page.isFail()) {
                return Result.fail(new UserStorageError(page.error));
            }
            records.push(...page.value.items.map(item => item.value));
            cursor = page.value.cursor ?? undefined;
        } while (cursor);

        return Result.ok(UserTenants.fromRecords(records));
    }

    public add(userId: string, tenantId: string): Promise<Result<void, Abstraction.Error>> {
        const keys = UserTenantsKeys.of(userId);
        return this.write(keys, keys.tenant(tenantId), UserTenants.tenantRecord(tenantId));
    }

    /* Leaves a record that ends by itself, which keeps a lookup under way from adding the tenant. */
    public remove(userId: string, tenantId: string): Promise<Result<void, Abstraction.Error>> {
        const keys = UserTenantsKeys.of(userId);
        const record = UserTenants.removedTenantRecord(tenantId);
        const expiresAt = new Date(Date.now() + REMOVED_FOR_MS);
        return this.write(keys, keys.tenant(tenantId), record, { expiresAt });
    }

    public async addFound({
        userId,
        tenantIds,
        known
    }: Abstraction.FoundTenants): Promise<Result<void, Abstraction.Error>> {
        const missing = known.missingFrom(tenantIds);
        for (let start = 0; start < missing.length; start += CONCURRENT_WRITES) {
            const batch = missing.slice(start, start + CONCURRENT_WRITES);
            const written = await Promise.all(batch.map(id => this.addFoundTenant(userId, id)));
            const failed = written.find(result => result.isFail());
            if (failed) {
                return failed;
            }
        }

        return Result.ok();
    }

    public async markAsked({
        userId,
        storageIds,
        known
    }: Abstraction.AskedStorages): Promise<Result<void, Abstraction.Error>> {
        const keys = UserTenantsKeys.of(userId);
        for (const storageId of storageIds.filter(id => !known.wasAskedOn(id))) {
            const record = UserTenants.askedStorageRecord(storageId);
            const written = await this.write(keys, keys.askedStorage(storageId), record);
            if (written.isFail()) {
                return written;
            }
        }
        return Result.ok();
    }

    /* Whatever was written since the lookup started is newer than what the lookup found. */
    private addFoundTenant(
        userId: string,
        tenantId: string
    ): Promise<Result<void, Abstraction.Error>> {
        const keys = UserTenantsKeys.of(userId);
        const record = UserTenants.tenantRecord(tenantId);
        return this.write(keys, keys.tenant(tenantId), record, { condition: { exists: false } });
    }

    private async write(
        keys: UserTenantsKeys,
        key: string,
        record: UserTenantsRecord,
        options: Parameters<GlobalKeyValueStore.Interface["set"]>[2] = {}
    ): Promise<Result<void, Abstraction.Error>> {
        const { collection } = keys;
        const written = await this.store.set(key, record, { ...options, collection });
        if (written.isFail() && !(written.error instanceof KeyValueConditionFailedError)) {
            return Result.fail(new UserStorageError(written.error));
        }
        return Result.ok();
    }
}

export const UserTenantsRepository = Abstraction.createImplementation({
    implementation: UserTenantsRepositoryImpl,
    dependencies: [GlobalKeyValueStore]
});
