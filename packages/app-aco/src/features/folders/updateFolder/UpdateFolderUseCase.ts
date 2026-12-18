import { Folder } from "~/domain/folder/Folder.js";
import type { UpdateFolderParams } from "./abstractions.js";
import { UpdateFolderUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UpdateFolderRepository } from "./abstractions.js";

class UpdateFolderUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: UpdateFolderRepository.Interface) {}

    async execute(params: UpdateFolderParams): UseCaseAbstraction.Return {
        const folder = Folder.create(params);
        return this.repository.execute(folder);
    }
}

export const UpdateFolderUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateFolderUseCaseImpl,
    dependencies: [UpdateFolderRepository]
});
