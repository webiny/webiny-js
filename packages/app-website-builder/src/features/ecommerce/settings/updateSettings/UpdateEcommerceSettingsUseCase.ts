import { UpdateEcommerceSettingsUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { UpdateEcommerceSettingsRepository } from "./abstractions/index.js";

class UpdateEcommerceSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: UpdateEcommerceSettingsRepository.Interface) {}

    async execute(settings: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(settings);
    }
}

export const UpdateEcommerceSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateEcommerceSettingsUseCaseImpl,
    dependencies: [UpdateEcommerceSettingsRepository]
});
