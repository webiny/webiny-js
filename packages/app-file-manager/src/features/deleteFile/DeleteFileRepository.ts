import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { FilesListCache } from "../shared/abstractions.js";
import {
    DeleteFileRepository as RepositoryAbstraction,
    DeleteFileGateway,
    type DeleteFileGatewayParams
} from "./abstractions.js";

class DeleteFileRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: DeleteFileGateway.Interface,
        private cache: FilesListCache.Interface
    ) {}

    async execute(params: DeleteFileGatewayParams): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        runInAction(() => {
            this.cache.removeItems(item => item.id === params.id);
        });

        return Result.ok();
    }
}

export const DeleteFileRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteFileRepositoryImpl,
    dependencies: [DeleteFileGateway, FilesListCache]
});
