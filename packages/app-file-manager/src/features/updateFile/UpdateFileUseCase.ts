import { FileFieldsProvider } from "../shared/abstractions.js";
import { UpdateFileUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UpdateFileRepository } from "./abstractions.js";
import { type UpdateFileUseCaseParams } from "./abstractions.js";

class UpdateFileUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private repository: UpdateFileRepository.Interface,
        private fileFieldsProvider: FileFieldsProvider.Interface
    ) {}

    async execute(params: UpdateFileUseCaseParams): UseCaseAbstraction.Return {
        const fileFields = await this.fileFieldsProvider.execute();
        return this.repository.execute({
            id: params.id,
            data: params.data,
            fields: fileFields
        });
    }
}

export const UpdateFileUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateFileUseCaseImpl,
    dependencies: [UpdateFileRepository, FileFieldsProvider]
});
