import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { FilesListCache } from "../shared/abstractions.js";
import { DeleteFileRepository as RepositoryAbstraction } from "./abstractions.js";
import { DeleteFileGateway } from "./abstractions.js";
import { type DeleteFileGatewayParams } from "./abstractions.js";

class DeleteFileRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: DeleteFileGateway.Interface,
        private cache: FilesListCache.Interface
    ) {}

    async execute(params: DeleteFileGatewayParams): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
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
