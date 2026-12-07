import { Result } from "@webiny/feature/api";
import { StatusUseCase as Abstraction } from "./abstractions.js";
import { CredentialStore } from "~/features/credentials/abstractions.js";
import { ProfileSelector } from "~/features/profiles/abstractions.js";
import { CtlRuntime } from "~/features/runtime/abstractions.js";
import { LoginRequiredError } from "~/domain/errors.js";

class StatusUseCaseImpl implements Abstraction.Interface {
    constructor(
        private selector: ProfileSelector.Interface,
        private credentials: CredentialStore.Interface,
        private runtime: CtlRuntime.Interface
    ) {}

    async execute(explicit: string | undefined) {
        const profile = await this.selector.select(explicit);
        if (profile.isFail()) {
            const error = profile.error;
            if (error instanceof LoginRequiredError) {
                return Result.ok({
                    loggedIn: false,
                    profile: null,
                    loginCommand: error.data.loginCommand
                });
            }
            return Result.fail(error);
        }

        const stored = await this.credentials.get(profile.value);
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }

        const loggedIn =
            stored.value !== null && !profile.value.grantHasExpired(this.runtime.now());
        const status: Record<string, unknown> = {
            loggedIn,
            profile: profile.value.toJSON(),
            accessTokenExpiresAt: stored.value?.accessTokenExpiresAt.toISOString() ?? null
        };
        if (!loggedIn) {
            status.loginCommand = profile.value.loginInstruction().toString();
        }
        return Result.ok(status);
    }
}

export const StatusUseCase = Abstraction.createImplementation({
    implementation: StatusUseCaseImpl,
    dependencies: [ProfileSelector, CredentialStore, CtlRuntime]
});
