import { createRegisterBuildParamPlugin } from "@webiny/handler";
import { BuildParam } from "@webiny/api-core/features/buildParams/abstractions.js";
import { SELF_HOSTED_AUTH_BUILD_PARAM } from "@webiny/self-hosted-auth";

class SelfHostedAuthBuildParam implements BuildParam.Interface {
    key = SELF_HOSTED_AUTH_BUILD_PARAM;
    value = true;
}

const SelfHostedAuthInBuild = BuildParam.createImplementation({
    implementation: SelfHostedAuthBuildParam,
    dependencies: []
});

/**
 * Mirrors the build param `<SelfHostedAuth />` generates into `extensions.ts`. Without it the server
 * registers no self-hosted auth and nobody can log in.
 */
export const selfHostedAuth = createRegisterBuildParamPlugin(ctx => {
    ctx.container.register(SelfHostedAuthInBuild);
});
