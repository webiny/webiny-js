import { DeleteRoleUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeleteRoleRepository } from "./abstractions.js";

class DeleteRoleUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DeleteRoleRepository.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        return this.repository.execute(id);
    }
}

export const DeleteRoleUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteRoleUseCaseImpl,
    dependencies: [DeleteRoleRepository]
});
