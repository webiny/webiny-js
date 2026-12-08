import { TestHttpInputHandler } from "@webiny/api-kernel-core/features/testing";
import type { InputContext } from "@webiny/api-kernel-core";
import type { NextFunction } from "@webiny/api-kernel-core";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/abstractions.js";
import type { ITenantContext } from "@webiny/api-core/features/tenancy/TenantContext/abstractions.js";

/**
 * Test-only decorator on the HTTP event handler: sets the "root" tenant before the request is
 * dispatched (mirrors the prod tenant loader).
 */
class RootTenantInitializerImpl implements TestHttpInputHandler.Interface {
    constructor(
        private tenantCtx: ITenantContext,
        private inner: TestHttpInputHandler.Interface
    ) {}

    async execute(ctx: InputContext, next: NextFunction): Promise<any> {
        this.tenantCtx.setTenant({
            id: "root",
            name: "Root",
            description: "",
            status: "enabled",
            isInstalled: false,
            settings: {
                name: { full: "Root", slug: "root" },
                social: {},
                favicon: {},
                logo: {}
            } as any,
            tags: [],
            parent: null,
            path: "root",
            createdOn: new Date().toISOString(),
            savedOn: new Date().toISOString()
        });
        return this.inner.execute(ctx, next);
    }
}

export const RootTenantInitializer = TestHttpInputHandler.createDecorator({
    decorator: RootTenantInitializerImpl,
    dependencies: [TenantContext]
});
