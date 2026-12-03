import { Folder } from "~/domain/folder/Folder.js";
import { CreateFolderUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CreateFolderRepository } from "./abstractions.js";

class CreateFolderUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: CreateFolderRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const folder = Folder.create({
            title: params.title,
            slug: params.slug,
            type: params.type,
            parentId: params.parentId,
            permissions: params.permissions,
            extensions: params.extensions
        });

        return this.repository.execute(folder);
    }
}

export const CreateFolderUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateFolderUseCaseImpl,
    dependencies: [CreateFolderRepository]
});
