import { Result } from "@webiny/feature/api";
import { ListProfilesUseCase as Abstraction } from "./abstractions.js";
import { ProfileRepository } from "~/features/profiles/abstractions.js";

class ListProfilesUseCaseImpl implements Abstraction.Interface {
    constructor(private profiles: ProfileRepository.Interface) {}

    async execute() {
        const profiles = await this.profiles.list();
        if (profiles.isFail()) {
            return Result.fail(profiles.error);
        }
        const current = await this.profiles.getCurrentName();
        if (current.isFail()) {
            return Result.fail(current.error);
        }
        return Result.ok({
            current: current.value,
            profiles: profiles.value.map(profile => profile.toJSON())
        });
    }
}

export const ListProfilesUseCase = Abstraction.createImplementation({
    implementation: ListProfilesUseCaseImpl,
    dependencies: [ProfileRepository]
});
