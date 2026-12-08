import { DeleteTeamUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeleteTeamRepository } from "./abstractions.js";

class DeleteTeamUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DeleteTeamRepository.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        return this.repository.execute(id);
    }
}

export const DeleteTeamUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteTeamUseCaseImpl,
    dependencies: [DeleteTeamRepository]
});
