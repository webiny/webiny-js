import {
    UpdateFrontendSettingsUseCase as UseCaseAbstraction,
    UpdateFrontendSettingsRepository
} from "./abstractions.js";

class UpdateFrontendSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: UpdateFrontendSettingsRepository.Interface) {}

    async execute(data: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(data);
    }
}

export const UpdateFrontendSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateFrontendSettingsUseCaseImpl,
    dependencies: [UpdateFrontendSettingsRepository]
});
