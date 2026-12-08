import { TestHttpInputHandler } from "@webiny/api-kernel-core/features/testing";
import { HeadlessCmsEndpointConfig } from "~/HeadlessCmsEndpointConfig.js";
import type { IHeadlessCmsEndpointConfig } from "~/HeadlessCmsEndpointConfig.js";
import type { InputContext } from "@webiny/api-kernel-core";
import type { NextFunction } from "@webiny/api-kernel-core";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { IIdentityContext } from "@webiny/api-core/features/security/IdentityContext/abstractions.js";

class CmsEndpointAccessDecoratorImpl implements TestHttpInputHandler.Interface {
    constructor(
        private identityCtx: IIdentityContext,
        private cmsConfig: IHeadlessCmsEndpointConfig,
        private inner: TestHttpInputHandler.Interface
    ) {}

    async execute(ctx: InputContext, next: NextFunction): Promise<any> {
        const { type } = this.cmsConfig;
        const permission = await this.identityCtx.getPermission(`cms.endpoint.${type}`);
        if (!permission) {
            return {
                statusCode: 401,
                body: {
                    data: null,
                    error: {
                        message: `Not allowed to access "${type}" endpoint.`,
                        code: "Security/Identity/NotAuthorized",
                        data: null,
                        stack: null
                    }
                }
            };
        }
        return this.inner.execute(ctx, next);
    }
}

export const CmsEndpointAccessDecorator = TestHttpInputHandler.createDecorator({
    decorator: CmsEndpointAccessDecoratorImpl,
    dependencies: [IdentityContext, HeadlessCmsEndpointConfig]
});
