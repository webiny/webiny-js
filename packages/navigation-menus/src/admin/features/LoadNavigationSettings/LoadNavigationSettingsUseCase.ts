import { LoadNavigationSettingsRepository } from "./abstractions/index.js";
import { LoadNavigationSettingsUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class LoadNavigationSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: LoadNavigationSettingsRepository.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        return this.repository.execute();
    }
}

export const LoadNavigationSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: LoadNavigationSettingsUseCaseImpl,
    dependencies: [LoadNavigationSettingsRepository]
});
