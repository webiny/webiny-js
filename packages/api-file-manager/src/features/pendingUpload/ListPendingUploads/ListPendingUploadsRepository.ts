import { Result } from "@webiny/feature/api";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import type { PendingUpload } from "~/domain/pendingUpload/PendingUpload.js";
import { PendingUploadModelProvider } from "../shared/abstractions.js";
import { PendingUploadEntryMapper } from "../shared/PendingUploadEntryMapper.js";
import { ListPendingUploadsRepository as RepositoryAbstraction } from "./abstractions.js";

/*
 * Open uploads are capped well below this, and expired ones are deleted when the user starts the
 * next one, so one page holds them all.
 */
const LIST_LIMIT = 100;

class ListPendingUploadsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private listLatestEntries: ListLatestEntriesUseCase.Interface,
        private modelProvider: PendingUploadModelProvider.Interface
    ) {}

    async execute(
        createdById: string
    ): Promise<Result<PendingUpload[], RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await this.listLatestEntries.execute(model.value, {
            where: { values: { createdById } },
            limit: LIST_LIMIT
        });
        if (result.isFail()) {
            return Result.fail(new FilePersistenceError(result.error));
        }

        const uploads: PendingUpload[] = [];
        for (const entry of result.value.entries) {
            uploads.push(PendingUploadEntryMapper.toPendingUpload(entry));
        }
        return Result.ok(uploads);
    }
}

export const ListPendingUploadsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListPendingUploadsRepositoryImpl,
    dependencies: [ListLatestEntriesUseCase, PendingUploadModelProvider]
});
