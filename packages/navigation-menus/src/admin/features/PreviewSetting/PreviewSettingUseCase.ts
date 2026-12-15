import { PreviewSettingRepository } from "./abstractions/index.js";
import { PreviewSettingUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class PreviewSettingUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: PreviewSettingRepository.Interface) {}

    async execute(
        key: string,
        value: string,
        context: Record<string, unknown>
    ): UseCaseAbstraction.Return {
        return this.repository.execute(key, value, context);
    }
}

export const PreviewSettingUseCase = UseCaseAbstraction.createImplementation({
    implementation: PreviewSettingUseCaseImpl,
    dependencies: [PreviewSettingRepository]
});
