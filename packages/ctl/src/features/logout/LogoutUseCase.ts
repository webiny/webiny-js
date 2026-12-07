import { Result } from "@webiny/feature/api";
import { LogoutUseCase as Abstraction } from "./abstractions.js";
import { CredentialStore } from "~/features/credentials/abstractions.js";
import { OAuthServerClient } from "~/features/oauthServer/abstractions.js";
import { ProfileSelector } from "~/features/profiles/abstractions.js";

class LogoutUseCaseImpl implements Abstraction.Interface {
    constructor(
        private selector: ProfileSelector.Interface,
        private credentials: CredentialStore.Interface,
        private oauth: OAuthServerClient.Interface
    ) {}

    async execute(explicit: string | undefined) {
        const profile = await this.selector.select(explicit);
        if (profile.isFail()) {
            return Result.fail(profile.error);
        }
        const name = profile.value.name.toString();

        const stored = await this.credentials.get(profile.value);
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }

        let revoked = false;
        const endpoint = profile.value.revocationEndpoint;
        if (stored.value && endpoint) {
            const revocation = await this.oauth.revoke(endpoint, stored.value.refreshToken);
            if (revocation.isFail()) {
                return Result.fail(revocation.error);
            }
            revoked = true;
        }

        const deleted = await this.credentials.delete(name);
        if (deleted.isFail()) {
            return Result.fail(deleted.error);
        }
        return Result.ok<Abstraction.Output>({ loggedOut: true, profile: name, revoked });
    }
}

export const LogoutUseCase = Abstraction.createImplementation({
    implementation: LogoutUseCaseImpl,
    dependencies: [ProfileSelector, CredentialStore, OAuthServerClient]
});
