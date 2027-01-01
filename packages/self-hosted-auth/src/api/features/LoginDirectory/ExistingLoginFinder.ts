import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { TenantScope } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { TenantStorageVisitor } from "@webiny/api-core/features/tenancy/TenantStorageVisitor/index.js";
import { AdminUsersRepository } from "@webiny/api-core/features/users/shared/abstractions.js";
import { CredentialsPersistenceError } from "~/api/domain/errors.js";
import { CredentialsRepository } from "~/api/repositories/CredentialsRepository.js";
import { GetCredentialByEmailStorageOperation } from "~/api/storage/credentials/index.js";
import { ExistingLoginFinder as Abstraction } from "./abstractions.js";
import { ExistingLoginsTaskStarter } from "./abstractions.js";
import { LoginEmailsRepository } from "./abstractions.js";

/* Somebody who signs in waits for it. */
const ANSWER_WITHIN_MS = 2_000;

class ExistingLoginFinderImpl implements Abstraction.Interface {
    public constructor(
        private readonly emails: LoginEmailsRepository.Interface,
        private readonly storages: TenantStorages.Interface,
        private readonly storageVisitor: TenantStorageVisitor.Interface,
        private readonly taskStarter: ExistingLoginsTaskStarter.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async addToMap(email: string): Promise<Result<true, CredentialsPersistenceError>> {
        const progress = await this.emails.getIndexProgress();
        if (progress.isFail()) {
            return Result.fail(progress.error);
        }
        const missing = progress.value.getMissing(this.storages.list());
        if (missing.length === 0) {
            return Result.ok(true);
        }

        const added = await this.addFrom(missing, email);
        await this.taskStarter.ensureStarted();
        return added;
    }

    private async addFrom(
        missing: string[][],
        email: string
    ): Promise<Result<true, CredentialsPersistenceError>> {
        for (const storageIds of missing) {
            const tenantId = await this.findTenantId(storageIds, email);
            if (tenantId.isFail()) {
                return Result.fail(tenantId.error);
            }
            if (tenantId.value !== null) {
                // `false` when it was added meanwhile: the map has it either way.
                const claimed = await this.emails.claim(email, tenantId.value);
                return claimed.isFail() ? Result.fail(claimed.error) : Result.ok(true);
            }
        }
        return Result.ok(true);
    }

    private async findTenantId(
        storageIds: string[],
        email: string
    ): Promise<Result<string | null, CredentialsPersistenceError>> {
        const visited = await this.storageVisitor.visit(
            (scope, tenants) => {
                const tenantIds = tenants.map(tenant => tenant.id);
                return this.findTenantIdOn(scope, tenantIds, email);
            },
            { filter: id => storageIds.includes(id), answerWithinMs: ANSWER_WITHIN_MS }
        );
        if (visited.isFail()) {
            this.logger.error({ error: visited.error }, "Could not look for an existing login.");
            return Result.fail(new CredentialsPersistenceError());
        }

        const { answers, failures } = visited.value;
        const found = answers.find(tenantId => tenantId !== null);
        if (found) {
            return Result.ok(found);
        }
        if (failures.size > 0) {
            this.logger.error(
                { errors: [...failures.values()], storages: [...failures.keys()] },
                "Could not look for an existing login on every storage."
            );
            return Result.fail(new CredentialsPersistenceError());
        }
        // No tenant runs on them, so they have no logins. A new system needs no task because of it.
        for (const id of storageIds.filter(id => visited.value.hasNoTenants(id))) {
            const marked = await this.emails.markIndexed(id);
            if (marked.isFail()) {
                return Result.fail(marked.error);
            }
        }
        return Result.ok(null);
    }

    private async findTenantIdOn(
        scope: TenantScope.Interface,
        tenantIds: string[],
        email: string
    ): Promise<string | null> {
        // A storage that isn't SQL has no logins.
        if (scope.resolveAll(GetCredentialByEmailStorageOperation).length === 0) {
            return null;
        }
        const credential = await scope.resolve(CredentialsRepository).getByEmail({ email });
        if (credential.isFail()) {
            throw credential.error;
        }
        if (!credential.value) {
            return null;
        }
        // A login has no tenant: its user tells whose it is. One that a moved tenant left has no user.
        const users = await scope
            .resolve(AdminUsersRepository)
            .getUserAcrossTenants({ id: credential.value.userId, tenants: tenantIds });
        if (users.isFail()) {
            throw users.error;
        }
        const [tenantId] = users.value.map(user => user.tenant).sort();
        return tenantId ?? null;
    }
}

export const ExistingLoginFinder = Abstraction.createImplementation({
    implementation: ExistingLoginFinderImpl,
    dependencies: [
        LoginEmailsRepository,
        TenantStorages,
        TenantStorageVisitor,
        ExistingLoginsTaskStarter,
        Logger
    ]
});
