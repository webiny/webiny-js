import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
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
        // the gateway's role: whatever it throws becomes a `GatewayError`.
        try {
            await logoutCallback();
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        return Result.ok();
    }
}

export const LogOutUseCase = UseCase.createImplementation({
    implementation: LogOutUseCaseImpl,
    dependencies: [AuthenticationContext, IdentityContext]
});
