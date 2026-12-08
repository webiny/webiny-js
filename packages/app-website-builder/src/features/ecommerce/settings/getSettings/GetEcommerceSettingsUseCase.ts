import { GetEcommerceSettingsUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { GetEcommerceSettingsRepository } from "./abstractions/index.js";

class GetEcommerceSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: GetEcommerceSettingsRepository.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        return this.repository.execute();
    }
}

export const GetEcommerceSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetEcommerceSettingsUseCaseImpl,
    dependencies: [GetEcommerceSettingsRepository]
});
