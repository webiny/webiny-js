import { createCtlContainer } from "./createCtlContainer.js";
import { ProfileSelector } from "~/features/profiles/abstractions.js";
import { AccessTokenProvider } from "~/features/tokens/abstractions.js";
import { ProcessRuntime } from "~/features/runtime/ProcessRuntime.js";
import type { CtlRuntime } from "~/features/runtime/abstractions.js";

export interface WebinyCtlTokenProviderParams {
    // The profile to use. Defaults to $WEBINYCTL_PROFILE, then the current profile.
    profile?: string;
    // The real process when not given.
    runtime?: CtlRuntime.Interface;
}

/**
 * A token provider for `new Webiny({ token })` that uses the login `webinyctl login` saved. Each
 * call returns a usable access token, refreshing it (and saving the rotated refresh token) when it
 * is about to expire. When there's no usable login, it throws an error whose message says which
 * `webinyctl login` command to run.
 *
 * ```ts
 * const sdk = new Webiny({ endpoint, tenant, token: createWebinyCtlTokenProvider() });
 * ```
 */
export function createWebinyCtlTokenProvider(
    params: WebinyCtlTokenProviderParams = {}
): () => Promise<string> {
    const runtime = params.runtime ?? new ProcessRuntime();
    const container = createCtlContainer(runtime);
    const selector = container.resolve(ProfileSelector);
    const tokens = container.resolve(AccessTokenProvider);

    return async () => {
        const profile = await selector.select(params.profile);
        if (profile.isFail()) {
            throw profile.error;
        }
        const token = await tokens.get(profile.value);
        if (token.isFail()) {
            throw token.error;
        }
        return token.value;
    };
}
