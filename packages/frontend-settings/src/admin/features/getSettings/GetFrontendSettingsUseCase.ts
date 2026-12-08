import { GetFrontendSettingsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetFrontendSettingsRepository } from "./abstractions.js";

class GetFrontendSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: GetFrontendSettingsRepository.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        return this.repository.execute();
    }
}

export const GetFrontendSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetFrontendSettingsUseCaseImpl,
    dependencies: [GetFrontendSettingsRepository]
});
