import { HttpRouter } from "@webiny/api-kernel-core";
import type { IHttpRequest } from "@webiny/api-kernel-core";
import type { IHttpResponse } from "@webiny/api-kernel-core";
import { WcpLicenseLoader } from "@webiny/api-core/features/wcp/WcpLicenseLoader.js";
import { ProjectStatus } from "@webiny/wcp";
import { projectStatusResponse } from "./projectStatusResponse.js";

/**
 * Answers every request with a 503 while WCP has the project shut down. Runs at request level,
 * before the tenant step, so a shut-down project builds no tenant scope and reads no storage.
 *
 * The license is the process-cached one: `registerApiRequestStack` refreshes it before the request
 * gets here, so a project WCP turns back on answers again within the cache's ~5 minutes.
 */
class HttpProjectShutDownDecoratorImpl implements HttpRouter.Interface {
    constructor(private decoratee: HttpRouter.Interface) {}

    async route(request: IHttpRequest): Promise<IHttpResponse> {
        const status = ProjectStatus.fromLicense(WcpLicenseLoader.getCached());
        if (status.isShutDown()) {
            return projectStatusResponse(
                503,
                ProjectStatus.SHUT_DOWN_CODE,
                "This project has been shut down.",
                status
            );
        }
        return this.decoratee.route(request);
    }
}

export const HttpProjectShutDownDecorator = HttpRouter.createDecorator({
    decorator: HttpProjectShutDownDecoratorImpl,
    dependencies: []
});
