import { Result } from "@webiny/feature/api";
import { AccessTokenProvider as Abstraction } from "./abstractions.js";
import { CredentialStore } from "~/features/credentials/abstractions.js";
import { ProfileLock } from "~/features/locking/abstractions.js";
import { OAuthServerClient } from "~/features/oauthServer/abstractions.js";
import { CtlRuntime } from "~/features/runtime/abstractions.js";
import { LoginRequiredError } from "~/domain/errors.js";
import { OAuthServerError } from "~/domain/errors.js";
import type { Profile } from "~/domain/Profile.js";

function loginRequired(profile: Profile, reason: string): LoginRequiredError {
    return new LoginRequiredError({
        reason,
        loginCommand: profile.loginInstruction().toString(),
        profile: profile.name.toString()
    });
}

class AccessTokenProviderImpl implements Abstraction.Interface {
    constructor(
        private credentials: CredentialStore.Interface,
        private lock: ProfileLock.Interface,
        private oauth: OAuthServerClient.Interface,
        private runtime: CtlRuntime.Interface
    ) {}

    async get(profile: Profile): Promise<Result<string, Abstraction.Error>> {
        if (profile.grantHasExpired(this.runtime.now())) {
            await this.credentials.delete(profile.name.toString());
            return Result.fail(loginRequired(profile, "The login has expired."));
        }

        const stored = await this.credentials.get(profile);
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }
        if (!stored.value) {
            return Result.fail(loginRequired(profile, "This profile is logged out."));
        }
        if (!stored.value.needsRefresh(this.runtime.now())) {
            return Result.ok(stored.value.accessToken);
        }

        const locked = await this.lock.withLock(profile.name.toString(), () => {
            return this.refresh(profile);
        });
        if (locked.isFail()) {
            return Result.fail(locked.error);
        }
        return locked.value;
    }

    private async refresh(profile: Profile): Promise<Result<string, Abstraction.Error>> {
        // Another process may have refreshed while this one waited for the lock.
        const current = await this.credentials.get(profile);
        if (current.isFail()) {
            return Result.fail(current.error);
        }
        if (!current.value) {
            return Result.fail(loginRequired(profile, "This profile is logged out."));
        }
        if (!current.value.needsRefresh(this.runtime.now())) {
            return Result.ok(current.value.accessToken);
        }

        const refreshed = await this.oauth.refresh(
            profile.tokenEndpoint,
            current.value.refreshToken
        );
        if (refreshed.isFail()) {
            const error = refreshed.error;
            if (error instanceof OAuthServerError && error.isInvalidGrant()) {
                await this.credentials.delete(profile.name.toString());
                return Result.fail(
                    loginRequired(
                        profile,
                        "The login has ended: it expired, or it was revoked in Webiny Admin."
                    )
                );
            }
            return Result.fail(error);
        }

        const saved = await this.credentials.replace(profile, refreshed.value);
        if (saved.isFail()) {
            return Result.fail(saved.error);
        }
        return Result.ok(refreshed.value.accessToken);
    }
}

export const AccessTokenProvider = Abstraction.createImplementation({
    implementation: AccessTokenProviderImpl,
    dependencies: [CredentialStore, ProfileLock, OAuthServerClient, CtlRuntime]
});
