import { registerHttpRouteInstance } from "@webiny/api-kernel-core/features/testing/index.js";
import type { IHttpRoute } from "@webiny/api-kernel-core";
import { createRegisterExtensionPlugin } from "@webiny/handler";

export const createRouteExtension = (
    method: string,
    path: string,
    handle: IHttpRoute["handle"]
) => {
    return createRegisterExtensionPlugin(ctx => {
        registerHttpRouteInstance(ctx.container, { method, path, route: { handle } });
    });
};
