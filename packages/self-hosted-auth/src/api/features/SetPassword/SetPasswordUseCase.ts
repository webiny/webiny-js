import { Result } from "@webiny/feature/api";
import { SetPasswordUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { SetPasswordInput } from "./abstractions.js";
import { AccountExistsError } from "~/api/domain/errors.js";
import { CredentialsPersistenceError } from "~/api/domain/errors.js";
import { WeakPasswordError } from "~/api/domain/errors.js";
import { passwordPolicy } from "~/api/domain/passwordPolicy.js";
import { CredentialsRepository } from "~/api/repositories/CredentialsRepository.js";
import type { StorageCredential } from "~/api/storage/credentials/index.js";
import { Hasher } from "@webiny/api-core/features/hashing/index.js";
import { AdminUsersRepository } from "@webiny/api-core/features/users/shared/abstractions.js";
import { LoginDirectory } from "~/api/features/LoginDirectory/index.js";

class SetPasswordUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private credentials: CredentialsRepository.Interface,
        private hasher: Hasher.Interface,
        private directory: LoginDirectory.Interface,
        private users: AdminUsersRepository.Interface
    ) {}

    async execute(input: SetPasswordInput): Promise<Result<true, UseCaseAbstraction.Error>> {
        /*
         * No authorization here: the callers own it. The admin user use cases check
         * `adminUsers.user` (or that the caller is changing their own account), and the
         * installer and the reset flows have their own proof of who is asking.
         */

        const policy = passwordPolicy.safeParse(input.password);
        if (!policy.success) {
            return Result.fail(new WeakPasswordError("Password must be at least 8 characters."));
        }

        // Only held until the login is saved: if that fails, a free email gets free again by itself.
        const held = await this.directory.hold(input.email);
        if (held.isFail()) {
            return Result.fail(held.error);
        }

        const freed = await this.removeLeftoverLogin(input);
        if (freed.isFail()) {
            return Result.fail(freed.error);
        }

        const passwordHash = await this.hasher.hash(input.password);

        const found = await this.credentials.getByUserId({ userId: input.userId });
        if (found.isFail()) {
            return Result.fail(found.error);
        }

        const existing = found.value;

        const now = nowIso();
        const credential: StorageCredential = {
            userId: input.userId,
            email: input.email,
            passwordHash,
            createdOn: existing?.createdOn ?? now,
            updatedOn: now
        };

        const saved = await this.credentials.save({ credential });
        if (saved.isFail()) {
            return Result.fail(saved.error);
        }

        const claimed = await this.directory.claim(input.email);
        if (claimed.isFail()) {
            return Result.fail(claimed.error);
        }

        return Result.ok(true);
    }

    /*
     * The email is this tenant's, so a login of another user that still has it here is a leftover: its
     * tenant moved to another storage, or its user was deleted without it. An email is unique in a
     * storage, so it has to go before this login is saved.
     */
    private async removeLeftoverLogin({
        userId,
        email
    }: SetPasswordInput): Promise<Result<true, UseCaseAbstraction.Error>> {
        const found = await this.credentials.getByEmail({ email });
        if (found.isFail()) {
            return Result.fail(found.error);
        }
        const login = found.value;
        if (!login || login.userId === userId) {
            return Result.ok(true);
        }

        const owner = await this.users.get({ id: login.userId });
        if (owner.isOk()) {
            return Result.fail(new AccountExistsError(email));
        }
        if (owner.error.code !== "Security/AdminUser/NotFound") {
            return Result.fail(new CredentialsPersistenceError());
        }
        return this.credentials.delete({ userId: login.userId });
    }
}

// `new Date()` is used at call time (runtime), not in a workflow context.
const nowIso = () => new Date().toISOString();

export const SetPasswordUseCase = UseCaseAbstraction.createImplementation({
    implementation: SetPasswordUseCaseImpl,
    dependencies: [CredentialsRepository, Hasher, LoginDirectory, AdminUsersRepository]
});
