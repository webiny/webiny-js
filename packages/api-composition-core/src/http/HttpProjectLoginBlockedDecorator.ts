import { HttpRouteDispatcher } from "@webiny/api-kernel-core";
import type { IHttpRequest } from "@webiny/api-kernel-core";
import type { IHttpResponse } from "@webiny/api-kernel-core";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { WcpLicenseLoader } from "@webiny/api-core/features/wcp/WcpLicenseLoader.js";
import { ProjectStatus } from "@webiny/wcp";
import { projectStatusResponse } from "./projectStatusResponse.js";

/**
 * Answers an admin user's request with a 403 while WCP has the project's logins blocked. API keys
 * and anonymous requests go through, so the website and other API consumers keep working.
 *
 * Runs in the tenant's scope, after `HttpIdentityLoaderDecorator` has set the identity: it has to be
 * registered before that decorator, which then wraps it.
 */
class HttpProjectLoginBlockedDecoratorImpl implements HttpRouteDispatcher.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private decoratee: HttpRouteDispatcher.Interface
    ) {}

    async route(request: IHttpRequest): Promise<IHttpResponse> {
        const status = ProjectStatus.fromLicense(WcpLicenseLoader.getCached());
        if (status.isLoginBlocked() && this.identityContext.getIdentity().isAdmin()) {
            return projectStatusResponse(
                403,
                ProjectStatus.LOGIN_BLOCKED_CODE,
                "Logging in to this project has been blocked.",
                status
            );
        }
        return this.decoratee.route(request);
    }
}

export const HttpProjectLoginBlockedDecorator = HttpRouteDispatcher.createDecorator({
    decorator: HttpProjectLoginBlockedDecoratorImpl,
    dependencies: [IdentityContext]
});
