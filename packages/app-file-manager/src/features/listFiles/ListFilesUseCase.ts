import { Result } from "@webiny/feature/admin";
import { ListFilesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListFilesRepository } from "./abstractions.js";
import { type ListFilesUseCaseParams } from "./abstractions.js";

class ListFilesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ListFilesRepository.Interface) {}

    async execute(params: ListFilesUseCaseParams): UseCaseAbstraction.Return {
        const result = await this.repository.execute({
            search: params.search,
            where: params.where,
            sort: params.sort,
            limit: params.limit,
            after: params.after
        });

        if (result.isFail()) {
            return Result.fail(result.error);
        }

        return Result.ok({
            data: result.value.data,
            meta: result.value.meta
        });
    }
}

export const ListFilesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListFilesUseCaseImpl,
    dependencies: [ListFilesRepository]
});
