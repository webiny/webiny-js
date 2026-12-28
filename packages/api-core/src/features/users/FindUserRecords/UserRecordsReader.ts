import { Result } from "@webiny/feature/api";
import { UserTenants } from "~/domain/users/UserTenants.js";
import { Logger } from "~/features/logger/index.js";
import { TenantStorageVisitor } from "~/features/tenancy/TenantStorageVisitor/index.js";
import { AdminUsersRepository } from "~/features/users/shared/abstractions.js";
import { UserStorageError } from "~/features/users/shared/errors.js";
import { UserTenantsRepository } from "~/features/users/UserTenants/index.js";
import { UserRecordsReader as Abstraction } from "./abstractions.js";

/* A person who signs in waits for the storages that weren't asked for them yet. */
const ANSWER_WITHIN_MS = 2_000;

class UserRecordsReaderImpl implements Abstraction.Interface {
    public constructor(
        private readonly storageVisitor: TenantStorageVisitor.Interface,
        private readonly userTenants: UserTenantsRepository.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async readAll(id: string): Abstraction.Return {
        const known = await this.userTenants.get(id);
        if (known.isFail()) {
            // The records can be found all the same. What the map has is unknown, so it isn't changed.
            this.logger.warn({ error: known.error }, "Could not read which tenants a user is in.");
            return this.read(id, null);
        }
        return this.read(id, known.value);
    }

    public readRemaining(id: string, known: UserTenants): Abstraction.Return {
        return this.read(id, known, {
            filter: storageId => !known.wasAskedOn(storageId),
            answerWithinMs: ANSWER_WITHIN_MS
        });
    }

    private async read(
        id: string,
        known: UserTenants | null,
        options?: TenantStorageVisitor.Options
    ): Abstraction.Return {
        let areTenantsSaved = true;
        const visited = await this.storageVisitor.visit(async (scope, tenants) => {
            const users = await scope.resolve(AdminUsersRepository).getUserAcrossTenants({
                id,
                tenants: tenants.map(tenant => tenant.id)
            });
            if (users.isFail()) {
                throw users.error;
            }
            if (known) {
                // Right away: another storage can take long to fail.
                const tenantIds = users.value.map(user => user.tenant);
                const saved = await scope
                    .resolve(UserTenantsRepository)
                    .addFound({ userId: id, tenantIds, known });
                if (saved.isFail()) {
                    areTenantsSaved = false;
                    this.logNotSaved(saved.error);
                }
            }
            return users.value;
        }, options);
        if (visited.isFail()) {
            return Result.fail(new UserStorageError(visited.error));
        }

        /*
         * All together: if only the storages that answered counted as asked, a tenant that later moves
         * to one of them from a storage that failed would never be found. The same goes for a tenant
         * without a storage, whose record is corrected later.
         */
        const { storageIds, errors } = visited.value;
        if (known && areTenantsSaved && errors.length === 0) {
            const marked = await this.userTenants.markAsked({ userId: id, storageIds, known });
            if (marked.isFail()) {
                this.logNotSaved(marked.error);
            }
        }
        return Result.ok(visited.value);
    }

    /* The records are found all the same, and the next lookup asks the storages again. */
    private logNotSaved(error: Error): void {
        this.logger.warn({ error }, "Could not save which tenants a user is in.");
    }
}

export const UserRecordsReader = Abstraction.createImplementation({
    implementation: UserRecordsReaderImpl,
    dependencies: [TenantStorageVisitor, UserTenantsRepository, Logger]
});
