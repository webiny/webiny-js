import { ListSettingPlaceholdersRepository } from "./abstractions.js";
import { ListSettingPlaceholdersUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListSettingPlaceholdersUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ListSettingPlaceholdersRepository.Interface) {}

    async execute(key: string, context: Record<string, unknown> | null): UseCaseAbstraction.Return {
        return this.repository.execute(key, context);
    }
}

export const ListSettingPlaceholdersUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListSettingPlaceholdersUseCaseImpl,
    dependencies: [ListSettingPlaceholdersRepository]
});
