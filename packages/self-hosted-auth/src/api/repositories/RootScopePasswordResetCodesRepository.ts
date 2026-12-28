import { Result } from "@webiny/feature/api";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { PasswordResetPersistenceError } from "~/api/domain/errors.js";
import type { StoredPasswordResetCode } from "~/api/storage/passwordResetCodes/index.js";
import { PasswordResetCodesRepository } from "./PasswordResetCodesRepository.js";

type Repository = PasswordResetCodesRepository.Interface;

/*
 * The reset codes of a scope that isn't on the default storage. A reset is asked for before its tenant
 * is known, also for addresses with no account, so all codes are on root's storage.
 */
class RootScopePasswordResetCodesRepositoryImpl implements Repository {
    public constructor(private readonly tenantScopes: TenantScopes.Interface) {}

    public countRequestsSince(params: { email: string; since: string }) {
        return this.inRoot(codes => codes.countRequestsSince(params));
    }

    public issue(params: { code: StoredPasswordResetCode }) {
        return this.inRoot(codes => codes.issue(params));
    }

    public setCodeHash(params: { id: string; codeHash: string }) {
        return this.inRoot(codes => codes.setCodeHash(params));
    }

    public listLive(params: { email: string; now: string }) {
        return this.inRoot(codes => codes.listLive(params));
    }

    public recordFailedAttempt(params: { id: string }) {
        return this.inRoot(codes => codes.recordFailedAttempt(params));
    }

    public spendAllForEmail(params: { email: string; usedOn: string }) {
        return this.inRoot(codes => codes.spendAllForEmail(params));
    }

    private async inRoot<T>(
        cb: (codes: Repository) => Promise<Result<T, PasswordResetPersistenceError>>
    ): Promise<Result<T, PasswordResetPersistenceError>> {
        try {
            return await this.tenantScopes.withRootTenant(scope => {
                return cb(scope.resolve(PasswordResetCodesRepository));
            });
        } catch {
            return Result.fail(new PasswordResetPersistenceError());
        }
    }
}

export const RootScopePasswordResetCodesRepository =
    PasswordResetCodesRepository.createImplementation({
        implementation: RootScopePasswordResetCodesRepositoryImpl,
        dependencies: [TenantScopes]
    });
