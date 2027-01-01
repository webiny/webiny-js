import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { TenantScope } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { TenantStorageVisitor } from "@webiny/api-core/features/tenancy/TenantStorageVisitor/index.js";
import { CredentialsPersistenceError } from "~/api/domain/errors.js";
import type { LoginIndexProgress } from "~/api/domain/LoginIndexProgress.js";
import { CredentialsRepository } from "~/api/repositories/CredentialsRepository.js";
import { ListTenantLoginsStorageOperation } from "~/api/storage/credentials/index.js";
import { ExistingLoginsIndexer as Abstraction } from "./abstractions.js";
import { LoginEmailsRepository } from "./abstractions.js";

const PAGE_SIZE = 500;
/* Fewer than a connection pool usually has, because the API keeps serving requests meanwhile. */
const CONCURRENT_LOGINS = 4;

type IndexingResult = Promise<Result<Abstraction.Indexed, CredentialsPersistenceError>>;
type ShouldPause = Abstraction.Params["shouldPause"];

class ExistingLoginsIndexerImpl implements Abstraction.Interface {
    public constructor(
        private readonly emails: LoginEmailsRepository.Interface,
        private readonly storages: TenantStorages.Interface,
        private readonly storageVisitor: TenantStorageVisitor.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async index({ shouldPause, upTo }: Abstraction.Params): IndexingResult {
        try {
            const progress = await this.emails.getIndexProgress();
            if (progress.isFail()) {
                return Result.fail(progress.error);
            }
            for (const storageIds of this.getMissing(progress.value, upTo)) {
                const indexed = await this.indexStorages(storageIds, progress.value, shouldPause);
                if (indexed.isFail() || indexed.value === "paused") {
                    return indexed;
                }
            }
            return Result.ok("finished");
        } catch (error) {
            this.logger.error({ error }, "Could not add the existing logins to root's map.");
            return Result.fail(new CredentialsPersistenceError());
        }
    }

    private getMissing(progress: LoginIndexProgress, upTo: string | undefined): string[][] {
        const storages = this.storages.list();
        return upTo ? progress.getMissingUpTo(upTo, storages) : progress.getMissing(storages);
    }

    private async indexStorages(
        ids: string[],
        progress: LoginIndexProgress,
        shouldPause: ShouldPause
    ): IndexingResult {
        const visited = await this.storageVisitor.visit(
            async (scope, tenants) => {
                const tenantIds = tenants.map(tenant => tenant.id);
                const place = progress.getPlace(scope.storage);
                return this.indexStorage(scope, tenantIds, place, shouldPause);
            },
            { filter: id => ids.includes(id) }
        );
        if (visited.isFail()) {
            throw visited.error;
        }

        const { failures, unplaced } = visited.value;
        if (unplaced.length > 0) {
            // They can't run at all, and one of them must not keep everybody else from signing in.
            this.logger.error(
                { errors: unplaced },
                "The logins of tenants without a storage can't be added to root's map."
            );
        }
        for (const id of ids) {
            // No tenant runs on it, so it has no logins.
            if (visited.value.hasNoTenants(id)) {
                await this.markIndexed(this.emails, id);
            }
        }
        if (failures.size > 0) {
            this.logger.error(
                { errors: [...failures.values()], storages: [...failures.keys()] },
                "Could not add every storage's logins to root's map."
            );
            return Result.fail(new CredentialsPersistenceError());
        }
        return Result.ok(visited.value.answers.includes("paused") ? "paused" : "finished");
    }

    private async indexStorage(
        scope: TenantScope.Interface,
        tenants: string[],
        place: string | null,
        shouldPause: ShouldPause
    ): Promise<Abstraction.Indexed> {
        const emails = scope.resolve(LoginEmailsRepository);
        // A storage that isn't SQL has no logins.
        const [listLogins] = scope.resolveAll(ListTenantLoginsStorageOperation);
        let after = place;
        let isLast = !listLogins;
        while (!isLast) {
            if (shouldPause()) {
                return "paused";
            }
            const page: ListTenantLoginsStorageOperation.Page = await listLogins.execute({
                tenants,
                after,
                limit: PAGE_SIZE
            });
            for (let start = 0; start < page.logins.length; start += CONCURRENT_LOGINS) {
                const batch = page.logins.slice(start, start + CONCURRENT_LOGINS);
                await Promise.all(batch.map(login => this.addLogin(scope, login)));
            }
            after = page.next;
            isLast = after === null;
            if (after !== null) {
                const saved = await emails.saveIndexPlace(scope.storage, after);
                if (saved.isFail()) {
                    throw saved.error;
                }
            }
        }
        await this.markIndexed(emails, scope.storage);
        return "finished";
    }

    private async markIndexed(
        emails: LoginEmailsRepository.Interface,
        storageId: string
    ): Promise<void> {
        const marked = await emails.markIndexed(storageId);
        if (marked.isFail()) {
            throw marked.error;
        }
    }

    private async addLogin(
        scope: TenantScope.Interface,
        { email, tenant, userId }: ListTenantLoginsStorageOperation.Login
    ): Promise<void> {
        const emails = scope.resolve(LoginEmailsRepository);
        // One read, where a claim that finds the email taken costs two transactions.
        const known = await emails.getTenantId(email);
        if (known.isFail()) {
            throw known.error;
        }
        if (known.value === tenant) {
            return;
        }
        const claimed = known.value === null ? await emails.claim(email, tenant) : Result.ok(false);
        if (claimed.isFail()) {
            throw claimed.error;
        }
        if (!claimed.value) {
            this.logger.warn(
                { tenant, userId },
                "This user can't sign in: a user of another tenant already signs in with the same email."
            );
            return;
        }
        await this.releaseIfDeleted(scope, email, tenant);
    }

    /*
     * A login can be deleted after its page was read. Its email wasn't in the map yet then, so the
     * delete couldn't free it, and nobody could ever use it again. Checked after the claim: a login
     * deleted from now on frees its email itself.
     */
    private async releaseIfDeleted(
        scope: TenantScope.Interface,
        email: string,
        tenant: string
    ): Promise<void> {
        // By email, not by user: the user can have another email now.
        const login = await scope.resolve(CredentialsRepository).getByEmail({ email });
        if (login.isFail()) {
            throw login.error;
        }
        if (login.value) {
            return;
        }
        const released = await scope.resolve(LoginEmailsRepository).release(email, tenant);
        if (released.isFail()) {
            throw released.error;
        }
    }
}

export const ExistingLoginsIndexer = Abstraction.createImplementation({
    implementation: ExistingLoginsIndexerImpl,
    dependencies: [LoginEmailsRepository, TenantStorages, TenantStorageVisitor, Logger]
});
