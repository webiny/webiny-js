import { Result } from "@webiny/feature/api";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { KeyNotFoundError } from "@webiny/api-core/features/keyValueStore/index.js";
import { KeyValueConditionFailedError } from "@webiny/api-core/features/keyValueStore/index.js";
import { CredentialsPersistenceError } from "~/api/domain/errors.js";
import { LoginEmailKeys } from "~/api/domain/LoginEmailKeys.js";
import { LoginIndexProgress } from "~/api/domain/LoginIndexProgress.js";
import type { LoginIndexRecord } from "~/api/domain/LoginIndexProgress.js";
import { LoginEmailsRepository as Abstraction } from "./abstractions.js";

/* Long enough to create a user. A create that crashed doesn't block its email for longer. */
const RESERVED_FOR_MS = 5 * 60_000;

/* A run that fails, because a storage is down, is started again at the first sign-in after this. */
const START_AGAIN_AFTER_MS = 15 * 60_000;

class LoginEmailsRepositoryImpl implements Abstraction.Interface {
    public constructor(private readonly store: GlobalKeyValueStore.Interface) {}

    public async getTenantId(
        email: string
    ): Promise<Result<string | null, CredentialsPersistenceError>> {
        const found = await this.store.get<string>(LoginEmailKeys.email(email));
        if (found.isOk()) {
            return Result.ok(found.value);
        }
        if (found.error instanceof KeyNotFoundError) {
            return Result.ok(null);
        }
        return Result.fail(new CredentialsPersistenceError());
    }

    public reserve(email: string, tenantId: string) {
        return this.write(email, tenantId, {
            condition: { exists: false },
            expiresAt: new Date(Date.now() + RESERVED_FOR_MS)
        });
    }

    public async hold(
        email: string,
        tenantId: string
    ): Promise<Result<boolean, CredentialsPersistenceError>> {
        const reserved = await this.reserve(email, tenantId);
        if (reserved.isFail() || reserved.value) {
            return reserved;
        }
        const owner = await this.getTenantId(email);
        return owner.isFail() ? Result.fail(owner.error) : Result.ok(owner.value === tenantId);
    }

    public async claim(email: string, tenantId: string) {
        const taken = await this.write(email, tenantId, { condition: { exists: false } });
        if (taken.isFail() || taken.value) {
            return taken;
        }
        // The tenant's own, perhaps only reserved: written again, it no longer expires.
        return this.write(email, tenantId, { condition: { equals: tenantId } });
    }

    public async release(
        email: string,
        tenantId: string
    ): Promise<Result<true, CredentialsPersistenceError>> {
        const deleted = await this.store.delete(LoginEmailKeys.email(email), {
            condition: { equals: tenantId }
        });
        if (deleted.isFail() && !(deleted.error instanceof KeyValueConditionFailedError)) {
            return Result.fail(new CredentialsPersistenceError());
        }
        return Result.ok(true);
    }

    public async noteIndexingStarted(): Promise<Result<boolean, CredentialsPersistenceError>> {
        const written = await this.store.set(LoginEmailKeys.INDEXING_STARTED, true, {
            condition: { exists: false },
            expiresAt: new Date(Date.now() + START_AGAIN_AFTER_MS)
        });
        return this.toWritten(written);
    }

    public async getIndexProgress(): Promise<
        Result<LoginIndexProgress, CredentialsPersistenceError>
    > {
        const records: LoginIndexRecord[] = [];
        let cursor: string | undefined;
        do {
            const page = await this.store.list<LoginIndexRecord>({
                collection: LoginEmailKeys.INDEXED_STORAGES,
                cursor
            });
            if (page.isFail()) {
                return Result.fail(new CredentialsPersistenceError());
            }
            records.push(...page.value.items.map(item => item.value));
            cursor = page.value.cursor ?? undefined;
        } while (cursor);
        return Result.ok(LoginIndexProgress.fromRecords(records));
    }

    public saveIndexPlace(storageId: string, after: string) {
        return this.writeProgress(LoginIndexProgress.partRecord(storageId, after));
    }

    public markIndexed(storageId: string) {
        return this.writeProgress(LoginIndexProgress.doneRecord(storageId));
    }

    private async writeProgress(
        record: LoginIndexRecord
    ): Promise<Result<true, CredentialsPersistenceError>> {
        const written = await this.store.set(
            LoginEmailKeys.indexedStorage(record.storage),
            record,
            {
                collection: LoginEmailKeys.INDEXED_STORAGES
            }
        );
        return written.isOk() ? Result.ok(true) : Result.fail(new CredentialsPersistenceError());
    }

    private async write(
        email: string,
        tenantId: string,
        options: Parameters<GlobalKeyValueStore.Interface["set"]>[2]
    ): Promise<Result<boolean, CredentialsPersistenceError>> {
        return this.toWritten(await this.store.set(LoginEmailKeys.email(email), tenantId, options));
    }

    /* `false` when the condition of the write didn't hold. */
    private toWritten(
        written: Awaited<ReturnType<GlobalKeyValueStore.Interface["set"]>>
    ): Result<boolean, CredentialsPersistenceError> {
        if (written.isOk()) {
            return Result.ok(true);
        }
        if (written.error instanceof KeyValueConditionFailedError) {
            return Result.ok(false);
        }
        return Result.fail(new CredentialsPersistenceError());
    }
}

export const LoginEmailsRepository = Abstraction.createImplementation({
    implementation: LoginEmailsRepositoryImpl,
    dependencies: [GlobalKeyValueStore]
});
