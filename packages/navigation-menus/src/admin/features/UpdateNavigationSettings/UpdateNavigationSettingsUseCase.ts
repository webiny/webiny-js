import { UpdateNavigationSettingsRepository } from "./abstractions.js";
import { UpdateNavigationSettingsUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { UpdateNavigationSettingsInput } from "./abstractions.js";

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
