import { LoadMenuSettingsRepository } from "./abstractions.js";
import { LoadMenuSettingsUseCase as UseCaseAbstraction } from "./abstractions.js";

class LoadMenuSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: LoadMenuSettingsRepository.Interface) {}

    async execute(menuId: string): UseCaseAbstraction.Return {
        return this.repository.execute(menuId);
    }
}

export const LoadMenuSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: LoadMenuSettingsUseCaseImpl,
    dependencies: [LoadMenuSettingsRepository]
});
