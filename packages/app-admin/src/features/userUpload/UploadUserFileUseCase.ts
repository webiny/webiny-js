import { UploadUserFileUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UploadUserFileRepository } from "./abstractions.js";

class UploadUserFileUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: UploadUserFileRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const UploadUserFileUseCase = UseCaseAbstraction.createImplementation({
    implementation: UploadUserFileUseCaseImpl,
    dependencies: [UploadUserFileRepository]
});
