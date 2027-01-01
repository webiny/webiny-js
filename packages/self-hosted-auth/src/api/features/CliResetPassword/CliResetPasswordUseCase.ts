import { Result } from "@webiny/feature/api";
import { CliResetPasswordUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { CliResetPasswordInput } from "./abstractions.js";
import { CredentialNotFoundForEmailError, InvalidResetTokenError } from "~/api/domain/errors.js";
import { CliResetTokenVerifier } from "~/api/domain/crypto/CliResetTokenVerifier.js";
import { LoginDirectory } from "~/api/features/LoginDirectory/index.js";
import { SetPasswordUseCase } from "~/api/features/SetPassword/index.js";

class CliResetPasswordUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private tokenVerifier: CliResetTokenVerifier.Interface,
        private directory: LoginDirectory.Interface
    ) {}

    async execute(input: CliResetPasswordInput): Promise<Result<true, UseCaseAbstraction.Error>> {
        const claims = this.tokenVerifier.verify(input.token);
        if (!claims) {
            return Result.fail(new InvalidResetTokenError());
        }

        // The token names the account, so the caller cannot redirect the reset at another
        // user by tampering with the request, only by minting a new token, which needs the
        // signing secret.
        const found = await this.directory.find(claims.email);
        if (found.isFail()) {
            return Result.fail(found.error);
        }

        const login = found.value;
        if (!login) {
            return Result.fail(new CredentialNotFoundForEmailError(claims.email));
        }

        // `SetPasswordUseCase` owns the password policy and the upsert. Its authorization is
        // the caller's job (see its implementation). Here the verified token is it. It runs in the
        // login's tenant, whose storage has the login.
        const { userId, email } = login.credential;
        return this.directory.inTenantOf(login, scope => {
            return scope
                .resolve(SetPasswordUseCase)
                .execute({ userId, email, password: input.password });
        });
    }
}

export const CliResetPasswordUseCase = UseCaseAbstraction.createImplementation({
    implementation: CliResetPasswordUseCaseImpl,
    dependencies: [CliResetTokenVerifier, LoginDirectory]
});
