import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { FilesListCache } from "../shared/abstractions.js";
import { FileFieldsProvider } from "../shared/abstractions.js";
import type { FmFile } from "../shared/types.js";
import { UpdateFileRepository as RepositoryAbstraction } from "./abstractions.js";
import { UpdateFileGateway } from "./abstractions.js";
import { type UpdateFileGatewayParams } from "./abstractions.js";

class UpdateFileRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: UpdateFileGateway.Interface,
        private cache: FilesListCache.Interface,
        private fileFieldsProvider: FileFieldsProvider.Interface
    ) {}

    async execute(params: UpdateFileGatewayParams): RepositoryAbstraction.Return {
        const fileFields = await this.fileFieldsProvider.execute();

        let file: FmFile;
        try {
            file = await this.gateway.execute({
                ...params,
                fields: params.fields.length > 0 ? params.fields : fileFields
            });
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        runInAction(() => {
            this.cache.updateItems(item => (item.id === file.id ? file : item));
        });

        return Result.ok(file);
    }
}

export const UpdateFileRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateFileRepositoryImpl,
    dependencies: [UpdateFileGateway, FilesListCache, FileFieldsProvider]
});
