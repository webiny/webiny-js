import { DeleteMenuRepository } from "./abstractions.js";
import { DeleteMenuUseCase as UseCaseAbstraction } from "./abstractions.js";

class DeleteMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: DeleteMenuRepository.Interface) {}

    async execute(menuId: string): UseCaseAbstraction.Return {
        return this.repository.execute(menuId);
    }
}

export const DeleteMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteMenuUseCaseImpl,
    dependencies: [DeleteMenuRepository]
});
