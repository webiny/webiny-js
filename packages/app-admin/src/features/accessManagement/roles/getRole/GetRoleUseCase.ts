import { GetRoleUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetRoleRepository } from "./abstractions.js";

class GetRoleUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: GetRoleRepository.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        return this.repository.execute(id);
    }
}

export const GetRoleUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetRoleUseCaseImpl,
    dependencies: [GetRoleRepository]
});
