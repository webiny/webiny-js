import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { FilesListCache } from "../shared/abstractions.js";
import { ListFilesRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListFilesGateway } from "./abstractions.js";
import { type ListFilesGatewayParams } from "./abstractions.js";
import { type ListFilesGatewayResult } from "./abstractions.js";

class ListFilesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: ListFilesGateway.Interface,
        private cache: FilesListCache.Interface
    ) {}

    async execute(params: ListFilesGatewayParams): RepositoryAbstraction.Return {
        let result: ListFilesGatewayResult;
        try {
            result = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        runInAction(() => {
            this.cache.addItems(result.data);
        });

        return Result.ok(result);
    }
}

export const ListFilesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListFilesRepositoryImpl,
    dependencies: [ListFilesGateway, FilesListCache]
});
