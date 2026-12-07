import { Container } from "@webiny/di";
import { CtlRuntime } from "~/features/runtime/abstractions.js";
import { HomeFeature } from "~/features/home/feature.js";
import { OutputFeature } from "~/features/output/feature.js";
import { HttpFeature } from "~/features/http/feature.js";
import { DiscoveryFeature } from "~/features/discovery/feature.js";
import { OAuthServerFeature } from "~/features/oauthServer/feature.js";
import { BrowserFeature } from "~/features/browser/feature.js";
import { LoopbackFeature } from "~/features/loopback/feature.js";
import { ProfilesFeature } from "~/features/profiles/feature.js";
import { CredentialsFeature } from "~/features/credentials/feature.js";
import { LockingFeature } from "~/features/locking/feature.js";
import { TokensFeature } from "~/features/tokens/feature.js";
import { WebinyApiFeature } from "~/features/api/feature.js";
import { LoginFeature } from "~/features/login/feature.js";
import { LogoutFeature } from "~/features/logout/feature.js";
import { WhoamiFeature } from "~/features/whoami/feature.js";
import { StatusFeature } from "~/features/status/feature.js";
import { ManageProfilesFeature } from "~/features/manageProfiles/feature.js";
import { CommandsFeature } from "~/features/commands/feature.js";

/**
 * Everything `webinyctl` and the exported token provider are made of. `register` runs last, so a
 * test can replace any part (the browser, the keychain) with its own.
 */
export function createCtlContainer(
    runtime: CtlRuntime.Interface,
    register?: (container: Container) => void
): Container {
    const container = new Container();
    container.registerInstance(CtlRuntime, runtime);

    HomeFeature.register(container);
    OutputFeature.register(container);
    HttpFeature.register(container);
    DiscoveryFeature.register(container);
    OAuthServerFeature.register(container);
    BrowserFeature.register(container);
    LoopbackFeature.register(container);
    ProfilesFeature.register(container);
    CredentialsFeature.register(container);
    LockingFeature.register(container);
    TokensFeature.register(container);
    WebinyApiFeature.register(container);

    LoginFeature.register(container);
    LogoutFeature.register(container);
    WhoamiFeature.register(container);
    StatusFeature.register(container);
    ManageProfilesFeature.register(container);
    CommandsFeature.register(container);

    register?.(container);

    return container;
}
