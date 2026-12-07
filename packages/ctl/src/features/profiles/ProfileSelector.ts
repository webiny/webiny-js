import { Result } from "@webiny/feature/api";
import { ProfileRepository } from "./abstractions.js";
import { ProfileSelector as Abstraction } from "./abstractions.js";
import { CtlRuntime } from "~/features/runtime/abstractions.js";
import { ProfileName } from "~/domain/ProfileName.js";
import { LoginInstruction } from "~/domain/LoginInstruction.js";
import { LoginRequiredError } from "~/domain/errors.js";
import { ProfileNotFoundError } from "~/domain/errors.js";
import { ENV_PROFILE } from "~/domain/constants.js";

class ProfileSelectorImpl implements Abstraction.Interface {
    constructor(
        private profiles: ProfileRepository.Interface,
        private runtime: CtlRuntime.Interface
    ) {}

    async select(explicit: string | undefined) {
        let requested = explicit || this.runtime.env[ENV_PROFILE] || null;
        if (!requested) {
            const current = await this.profiles.getCurrentName();
            if (current.isFail()) {
                return Result.fail(current.error);
            }
            requested = current.value;
        }

        if (!requested) {
            return Result.fail(
                new LoginRequiredError({
                    reason: "webinyctl isn't logged in to any Webiny API yet.",
                    loginCommand: LoginInstruction.generic().toString(),
                    profile: null
                })
            );
        }

        const name = ProfileName.parse(requested);
        if (name.isFail()) {
            return Result.fail(name.error);
        }

        const profile = await this.profiles.get(name.value.toString());
        if (profile.isFail()) {
            return Result.fail(profile.error);
        }
        if (!profile.value) {
            const names = await this.profiles.names();
            return Result.fail(new ProfileNotFoundError(requested, names));
        }
        return Result.ok(profile.value);
    }
}

export const ProfileSelector = Abstraction.createImplementation({
    implementation: ProfileSelectorImpl,
    dependencies: [ProfileRepository, CtlRuntime]
});
