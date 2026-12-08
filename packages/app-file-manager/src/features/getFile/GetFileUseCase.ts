import { GetFileUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetFileRepository } from "./abstractions.js";
import { type GetFileUseCaseParams } from "./abstractions.js";

class GetFileUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: GetFileRepository.Interface) {}

    async execute(params: GetFileUseCaseParams): UseCaseAbstraction.Return {
        return this.repository.execute({ id: params.id });
    }
}

export const GetFileUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetFileUseCaseImpl,
    dependencies: [GetFileRepository]
});
