import { RequestIdentityLoader } from "~/features/requestContext/abstractions.js";
import { IdentityContext } from "~/features/security/IdentityContext/index.js";
import { WcpLicenseProvider } from "~/features/wcp/WcpLicenseProvider.js";
import { ProjectShutDownError } from "./ProjectShutDownError.js";
import { ProjectLoginBlockedError } from "./ProjectLoginBlockedError.js";

/*
 * Every transport loads the identity through `RequestIdentityLoader`, HTTP and websockets alike, so
 * this is where WCP's project status refuses a request. API keys and anonymous identities pass a
 * login block, so the website keeps working.
 */
class RequestIdentityLoaderWithProjectStatusImpl implements RequestIdentityLoader.Interface {
    constructor(
        private licenseProvider: WcpLicenseProvider.Interface,
        private identityContext: IdentityContext.Interface,
        private decoratee: RequestIdentityLoader.Interface
    ) {}

    async establish(): Promise<void> {
        const license = this.licenseProvider.get();
        const status = license.getProjectStatus();
        if (status.isShutDown()) {
            throw new ProjectShutDownError(status);
        }

        await this.decoratee.establish();

        const identity = this.identityContext.getIdentity();
        if (status.isLoginBlocked() && identity.isAdmin()) {
            throw new ProjectLoginBlockedError(status);
        }
    }
}

export const RequestIdentityLoaderWithProjectStatus = RequestIdentityLoader.createDecorator({
    decorator: RequestIdentityLoaderWithProjectStatusImpl,
    dependencies: [WcpLicenseProvider, IdentityContext]
});
