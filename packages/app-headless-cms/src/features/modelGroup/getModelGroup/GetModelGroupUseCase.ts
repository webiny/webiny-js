import { GetModelGroupUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetModelGroupRepository } from "./abstractions.js";

class GetModelGroupUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: GetModelGroupRepository.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        return this.repository.execute(id);
    }
}

export const GetModelGroupUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetModelGroupUseCaseImpl,
    dependencies: [GetModelGroupRepository]
});
