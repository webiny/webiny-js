import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { LogOutUseCase as UseCase } from "./abstractions.js";
import { AuthenticationContext } from "~/features/security/AuthenticationContext/index.js";
import { IdentityContext } from "~/features/security/IdentityContext/index.js";

class LogOutUseCaseImpl implements UseCase.Interface {
    constructor(
        private authContext: AuthenticationContext.Interface,
        private identityContext: IdentityContext.Interface
    ) {}

    async execute(): UseCase.Return {
        const logoutCallback = this.authContext.getLogoutCallback();

        // Clear state
        this.identityContext.clear();
        this.authContext.clear();

        // The logout callback belongs to the identity provider (Cognito, Okta, ...), so it plays
        // the gateway's role: whatever it throws becomes a `DomainError`, with the original as `reason`.
        try {
            await logoutCallback();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        return Result.ok();
    }
}

export const LogOutUseCase = UseCase.createImplementation({
    implementation: LogOutUseCaseImpl,
    dependencies: [AuthenticationContext, IdentityContext]
});
