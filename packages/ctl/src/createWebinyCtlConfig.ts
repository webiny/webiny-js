import type { WebinyConfig } from "@webiny/sdk";
import { createCtlContainer } from "./createCtlContainer.js";
import { createWebinyCtlTokenProvider } from "./createWebinyCtlTokenProvider.js";
import { ProfileSelector } from "~/features/profiles/abstractions.js";
import { ProcessRuntime } from "~/features/runtime/ProcessRuntime.js";
import type { WebinyCtlTokenProviderParams } from "./createWebinyCtlTokenProvider.js";

/**
 * The whole `new Webiny(...)` config for a `webinyctl` profile: its API URL, its tenant and a token
 * provider. Throws, with the login command to run, when there's no such profile.
 *
 * ```ts
 * const sdk = new Webiny(await createWebinyCtlConfig());
 * ```
 */
export async function createWebinyCtlConfig(
    params: WebinyCtlTokenProviderParams = {}
): Promise<WebinyConfig> {
    const runtime = params.runtime ?? new ProcessRuntime();
    const container = createCtlContainer(runtime);
    const selector = container.resolve(ProfileSelector);
    const profile = await selector.select(params.profile);
    if (profile.isFail()) {
        throw profile.error;
    }

    // Pinned to the profile chosen now, even if the current profile changes later.
    const name = profile.value.name.toString();
    const token = createWebinyCtlTokenProvider({ profile: name, runtime });

    return {
        endpoint: profile.value.apiUrl.toString(),
        tenant: profile.value.tenant.id,
        token
    };
}
