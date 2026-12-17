import { WorkflowEditorRepository } from "~/admin/editor/repository/abstractions.js";
import { ListAppFoldersUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListAppFoldersUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: WorkflowEditorRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.listFolders(params);
    }
}

export const ListAppFoldersUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListAppFoldersUseCaseImpl,
    dependencies: [WorkflowEditorRepository]
});
