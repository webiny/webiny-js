import { UpdateNavigationSettingsRepository } from "./abstractions/index.js";
import { UpdateNavigationSettingsUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import type { UpdateNavigationSettingsInput } from "./abstractions/index.js";

class UpdateNavigationSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: UpdateNavigationSettingsRepository.Interface) {}

    async execute(input: UpdateNavigationSettingsInput): UseCaseAbstraction.Return {
        return this.repository.execute(input);
    }
}

export const UpdateNavigationSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateNavigationSettingsUseCaseImpl,
    dependencies: [UpdateNavigationSettingsRepository]
});
