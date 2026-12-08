import { ListCapabilitiesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListCapabilitiesRepository } from "./abstractions.js";

class ListCapabilitiesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ListCapabilitiesRepository.Interface) {}

    async execute(): Promise<void> {
        return this.repository.execute();
    }
}

export const ListCapabilitiesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListCapabilitiesUseCaseImpl,
    dependencies: [ListCapabilitiesRepository]
});
