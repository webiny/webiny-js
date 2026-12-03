import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { FilesListCache } from "../shared/abstractions.js";
import {
    ListFilesRepository as RepositoryAbstraction,
    ListFilesGateway,
    type ListFilesGatewayParams,
    type ListFilesGatewayResult
} from "./abstractions.js";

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
            return Result.fail(GatewayError.from(error));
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
