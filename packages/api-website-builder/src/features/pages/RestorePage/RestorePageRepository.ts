import { Result } from "@webiny/feature/api";
import { RestoreEntryFromBinUseCase } from "@webiny/api-headless-cms/features/contentEntry/RestoreEntryFromBin";
import { RestorePageRepository as RepositoryAbstraction } from "./abstractions.js";
import { PageModelProvider } from "~/domain/page/abstractions.js";
import { PageNotFoundError } from "~/domain/page/errors.js";
import { PagePersistenceError } from "~/domain/page/errors.js";
import { EntryToPageMapper } from "~/domain/page/EntryToPageMapper.js";

class RestorePageRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private restoreEntry: RestoreEntryFromBinUseCase.Interface,
        private pageModelProvider: PageModelProvider.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        const pageModel = await this.pageModelProvider.get();
        // Restore the entry
        const result = await this.restoreEntry.execute(pageModel, params.id);

        if (result.isFail()) {
            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.fail(new PageNotFoundError(params.id));
            }
            return Result.fail(new PagePersistenceError(result.error));
        }

        const page = EntryToPageMapper.toPage(result.value);
        return Result.ok(page);
    }
}

export const RestorePageRepository = RepositoryAbstraction.createImplementation({
    implementation: RestorePageRepositoryImpl,
    dependencies: [RestoreEntryFromBinUseCase, PageModelProvider]
});
