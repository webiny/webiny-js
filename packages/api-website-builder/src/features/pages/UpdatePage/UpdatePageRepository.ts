import { Result } from "@webiny/feature/api";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById";
import { UpdatePageRepository as RepositoryAbstraction } from "./abstractions.js";
import { PageModelProvider } from "~/domain/page/abstractions.js";
import { EntryToPageMapper } from "~/domain/page/EntryToPageMapper.js";
import { PageNotFoundError } from "~/domain/page/errors.js";
import { PagePersistenceError } from "~/domain/page/errors.js";
import { PageValidationError } from "~/domain/page/errors.js";

class UpdatePageRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private updateEntry: UpdateEntryUseCase.Interface,
        private getEntryById: GetEntryByIdUseCase.Interface,
        private pageModelProvider: PageModelProvider.Interface
    ) {}

    async execute(
        id: string,
        data: RepositoryAbstraction.UpdateData
    ): RepositoryAbstraction.Return {
        const pageModel = await this.pageModelProvider.get();
        // First, validate the page exists
        const getResult = await this.getEntryById.execute(pageModel, id);

        if (getResult.isFail()) {
            if (getResult.error.code === "Cms/Entry/NotFound") {
                return Result.fail(new PageNotFoundError(id));
            }
            return Result.fail(new PagePersistenceError(getResult.error));
        }

        // Update the entry
        const result = await this.updateEntry.execute(pageModel, id, {
            location: data.location,
            system: data.system,
            values: data
        });

        if (result.isFail()) {
            if (result.error.code === "Cms/Entry/ValidationError") {
                return Result.fail(new PageValidationError(result.error.message));
            }
            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.fail(new PageNotFoundError(id));
            }
            return Result.fail(new PagePersistenceError(result.error));
        }

        const page = EntryToPageMapper.toPage(result.value);
        return Result.ok(page);
    }
}

export const UpdatePageRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdatePageRepositoryImpl,
    dependencies: [UpdateEntryUseCase, GetEntryByIdUseCase, PageModelProvider]
});
