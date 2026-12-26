import { WorkflowEditorRepository } from "~/admin/editor/repository/abstractions.js";
import { FolderExistsUseCase as UseCaseAbstraction } from "./abstractions.js";

class FolderExistsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: WorkflowEditorRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.folderExists(params);
    }
}

export const FolderExistsUseCase = UseCaseAbstraction.createImplementation({
    implementation: FolderExistsUseCaseImpl,
    dependencies: [WorkflowEditorRepository]
});
