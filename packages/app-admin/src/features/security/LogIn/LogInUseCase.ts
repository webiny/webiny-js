import { Result } from "@webiny/feature/admin";
import { LogInRepository } from "./abstractions.js";
import { LogInUseCase as UseCase } from "./abstractions.js";
import { AuthenticationContext } from "~/features/security/AuthenticationContext/index.js";
import { IdentityContext } from "~/features/security/IdentityContext/index.js";
import { LoginTenantResolver } from "~/features/security/LoginTenantResolver/index.js";
import { TenantContext } from "~/features/tenancy/abstractions.js";
import { NoPermissionsError } from "~/domain/security/errors.js";
import { TenantSelectionFailedError } from "~/domain/security/errors.js";
import { hasAppPermissions } from "./hasAppPermissions.js";

class LoginUseCaseImpl implements UseCase.Interface {
    constructor(
        private authContext: AuthenticationContext.Interface,
        private identityContext: IdentityContext.Interface,
        private logInRepository: LogInRepository.Interface,
        private tenantResolver: LoginTenantResolver.Interface,
        private tenantContext: TenantContext.Interface
    ) {}

    async execute(params: UseCase.Params): UseCase.Return {
        // 1. Set authentication providers
        this.authContext.setIdTokenProvider(params.idTokenProvider);
        if (params.logoutCallback) {
            this.authContext.setLogoutCallback(params.logoutCallback);
        }

        // 2. Log in on the current tenant. If the user can't, find the tenant they can log into.
        const result = await this.logInRepository.login();
        if (result.isFail()) {
            const resolution = await this.tenantResolver.resolveError(result.error);
            return this.applyResolution(resolution, result.error);
        }

        const step = result.value;
        if (step.step === "selectTenant") {
            const resolution = await this.tenantResolver.resolveTenants(step.tenants);
            return this.applyResolution(resolution, new TenantSelectionFailedError());
        }

        const { identity } = step;

        // 3. Ensure identity has some permissions
        if (!hasAppPermissions(identity)) {
            return Result.fail(new NoPermissionsError());
        }

        // 4. Set identity (user is now "logged in")
        this.identityContext.setIdentity(identity);

        return Result.ok({ type: "loggedIn" });
    }

    /**
     * Apply the tenant resolver's decision. When it has nothing to switch to, the login fails
     * with `unresolved`.
     */
    private applyResolution(
        resolution: LoginTenantResolver.Resolution,
        unresolved: UseCase.Error
    ): Awaited<UseCase.Return> {
        switch (resolution.type) {
            case "switchTenant":
                // Setting the current tenant again changes nothing and would leave the login pending.
                if (resolution.tenantId === this.tenantContext.getCurrentTenant()) {
                    return Result.fail(unresolved);
                }
                // Changing the tenant reloads the app, which logs in again on the new tenant.
                this.tenantContext.setTenant(resolution.tenantId);
                return Result.ok({ type: "switchingTenant", tenantId: resolution.tenantId });
            case "selectTenant":
                return Result.ok({ type: "selectTenant", tenants: resolution.tenants });
            case "noTenantAccess":
                return Result.ok({ type: "noTenantAccess" });
            default:
                return Result.fail(unresolved);
        }
    }
}

export const LogInUseCase = UseCase.createImplementation({
    implementation: LoginUseCaseImpl,
    dependencies: [
        AuthenticationContext,
        IdentityContext,
        LogInRepository,
        LoginTenantResolver,
        TenantContext
    ]
});
