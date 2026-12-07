import { Result } from "@webiny/feature/api";
import { RemoveProfileUseCase as Abstraction } from "./abstractions.js";
import { CredentialStore } from "~/features/credentials/abstractions.js";
import { LogoutUseCase } from "~/features/logout/abstractions.js";
import { ProfileRepository } from "~/features/profiles/abstractions.js";
import { ProfileSelector } from "~/features/profiles/abstractions.js";

class RemoveProfileUseCaseImpl implements Abstraction.Interface {
    constructor(
        private selector: ProfileSelector.Interface,
        private logout: LogoutUseCase.Interface,
        private credentials: CredentialStore.Interface,
        private profiles: ProfileRepository.Interface
    ) {}

    async execute(name: string) {
        const profile = await this.selector.select(name);
        if (profile.isFail()) {
            return Result.fail(profile.error);
        }

        // The profile goes either way; whether its grant was revoked is reported, not required.
        const loggedOut = await this.logout.execute(name);
        const removed: Record<string, unknown> = {
            removed: profile.value.name.toString(),
            revoked: loggedOut.isOk() && loggedOut.value.revoked
        };
        if (loggedOut.isFail()) {
            removed.revokeError = { code: loggedOut.error.code, message: loggedOut.error.message };
            await this.credentials.delete(name);
        }

        const deleted = await this.profiles.remove(name);
        if (deleted.isFail()) {
            return Result.fail(deleted.error);
        }
        return Result.ok(removed);
    }
}

export const RemoveProfileUseCase = Abstraction.createImplementation({
    implementation: RemoveProfileUseCaseImpl,
    dependencies: [ProfileSelector, LogoutUseCase, CredentialStore, ProfileRepository]
});
