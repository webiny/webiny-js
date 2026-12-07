import { Result } from "@webiny/feature/api";
import { BrowserLoginFlow } from "./abstractions.js";
import { DeviceLoginFlow } from "./abstractions.js";
import { LoginUseCase as Abstraction } from "./abstractions.js";
import { WebinyApi } from "~/features/api/abstractions.js";
import { CredentialStore } from "~/features/credentials/abstractions.js";
import { AuthorizationServerDiscovery } from "~/features/discovery/abstractions.js";
import { OAuthServerClient } from "~/features/oauthServer/abstractions.js";
import { ProfileRepository } from "~/features/profiles/abstractions.js";
import { CtlRuntime } from "~/features/runtime/abstractions.js";
import { ApiUrl } from "~/domain/ApiUrl.js";
import { Profile } from "~/domain/Profile.js";
import { ProfileName } from "~/domain/ProfileName.js";
import { ApiUrlMissingError } from "~/domain/errors.js";
import { ProfileNotFoundError } from "~/domain/errors.js";
import type { CtlError } from "~/domain/errors.js";

interface Target {
    apiUrl: ApiUrl;
    // `--profile`, when given.
    name: ProfileName | null;
}

class LoginUseCaseImpl implements Abstraction.Interface {
    constructor(
        private discovery: AuthorizationServerDiscovery.Interface,
        private browserFlow: BrowserLoginFlow.Interface,
        private deviceFlow: DeviceLoginFlow.Interface,
        private api: WebinyApi.Interface,
        private profiles: ProfileRepository.Interface,
        private credentials: CredentialStore.Interface,
        private oauth: OAuthServerClient.Interface,
        private runtime: CtlRuntime.Interface
    ) {}

    async execute(input: Abstraction.Input) {
        const target = await this.resolveTarget(input);
        if (target.isFail()) {
            return Result.fail(target.error);
        }
        const { apiUrl, name } = target.value;

        const metadata = await this.discovery.discover(apiUrl);
        if (metadata.isFail()) {
            return Result.fail(metadata.error);
        }

        let tokens;
        if (input.device) {
            tokens = await this.deviceFlow.run(metadata.value);
        } else {
            tokens = await this.browserFlow.run(metadata.value, { openBrowser: input.openBrowser });
        }
        if (tokens.isFail()) {
            return Result.fail(tokens.error);
        }

        const session = await this.api.getCurrentSession({
            apiUrl,
            tenant: tokens.value.tenant,
            accessToken: tokens.value.accessToken
        });
        if (session.isFail()) {
            return Result.fail(session.error);
        }

        // Logging in to the same deployment and tenant again replaces that profile's login.
        let existing: Profile | null;
        if (name) {
            const named = await this.profiles.get(name.toString());
            if (named.isFail()) {
                return Result.fail(named.error);
            }
            existing = named.value;
        } else {
            const found = await this.profiles.findFor(apiUrl, tokens.value.tenant);
            if (found.isFail()) {
                return Result.fail(found.error);
            }
            existing = found.value;
        }

        let profileName = name ?? ProfileName.derive(apiUrl, tokens.value.tenant);
        if (!name && existing) {
            profileName = existing.name;
        }

        if (existing) {
            await this.endPreviousLogin(existing);
        }

        const stored = await this.credentials.saveNew(profileName.toString(), tokens.value);
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }

        const profile = Profile.create({
            name: profileName,
            apiUrl,
            metadata: metadata.value,
            session: session.value,
            credentialStore: stored.value,
            now: this.runtime.now()
        });
        const saved = await this.profiles.save(profile);
        if (saved.isFail()) {
            return Result.fail(saved.error);
        }
        const current = await this.profiles.setCurrent(profileName.toString());
        if (current.isFail()) {
            return Result.fail(current.error);
        }

        return Result.ok({ loggedIn: true, profile: profile.toJSON() });
    }

    private async resolveTarget(input: Abstraction.Input): Promise<Result<Target, CtlError<any>>> {
        let name: ProfileName | null = null;
        if (input.profile) {
            const parsed = ProfileName.parse(input.profile);
            if (parsed.isFail()) {
                return Result.fail(parsed.error);
            }
            name = parsed.value;
        }

        if (input.apiUrl) {
            const apiUrl = ApiUrl.parse(input.apiUrl);
            if (apiUrl.isFail()) {
                return Result.fail(apiUrl.error);
            }
            return Result.ok({ apiUrl: apiUrl.value, name });
        }

        // No URL: log in again to a saved profile, never guess a deployment.
        if (!name) {
            return Result.fail(new ApiUrlMissingError());
        }
        const profile = await this.profiles.get(name.toString());
        if (profile.isFail()) {
            return Result.fail(profile.error);
        }
        if (!profile.value) {
            const names = await this.profiles.names();
            return Result.fail(new ProfileNotFoundError(name.toString(), names));
        }
        return Result.ok({ apiUrl: profile.value.apiUrl, name });
    }

    /*
     * The tokens being replaced still hold a grant on the server. Revoke it so old logins don't
     * pile up under Connected apps. Best effort: the new login doesn't depend on it.
     */
    private async endPreviousLogin(previous: Profile): Promise<void> {
        const credentials = await this.credentials.get(previous);
        if (credentials.isOk() && credentials.value && previous.revocationEndpoint) {
            await this.oauth.revoke(previous.revocationEndpoint, credentials.value.refreshToken);
        }
        await this.credentials.delete(previous.name.toString());
    }
}

export const LoginUseCase = Abstraction.createImplementation({
    implementation: LoginUseCaseImpl,
    dependencies: [
        AuthorizationServerDiscovery,
        BrowserLoginFlow,
        DeviceLoginFlow,
        WebinyApi,
        ProfileRepository,
        CredentialStore,
        OAuthServerClient,
        CtlRuntime
    ]
});
