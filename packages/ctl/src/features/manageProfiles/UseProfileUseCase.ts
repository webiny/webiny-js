import { Result } from "@webiny/feature/api";
import { UseProfileUseCase as Abstraction } from "./abstractions.js";
import { ProfileRepository } from "~/features/profiles/abstractions.js";
import { ProfileSelector } from "~/features/profiles/abstractions.js";

class UseProfileUseCaseImpl implements Abstraction.Interface {
    constructor(
        private selector: ProfileSelector.Interface,
        private profiles: ProfileRepository.Interface
    ) {}

    async execute(name: string) {
        const profile = await this.selector.select(name);
        if (profile.isFail()) {
            return Result.fail(profile.error);
        }
        const current = await this.profiles.setCurrent(profile.value.name.toString());
        if (current.isFail()) {
            return Result.fail(current.error);
        }
        return Result.ok({ current: profile.value.name.toString() });
    }
}

export const UseProfileUseCase = Abstraction.createImplementation({
    implementation: UseProfileUseCaseImpl,
    dependencies: [ProfileSelector, ProfileRepository]
});
