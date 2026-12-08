import { Result } from "@webiny/feature/api";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById";
import { UpdateRedirectRepository as RepositoryAbstraction } from "./abstractions.js";
import { RedirectModelProvider } from "~/domain/redirect/abstractions.js";
import { RedirectValidationError } from "~/domain/redirect/errors.js";
import { RedirectNotFoundError } from "~/domain/redirect/errors.js";
import { RedirectPersistenceError } from "~/domain/redirect/errors.js";
import { EntryToRedirectMapper } from "~/domain/redirect/EntryToRedirectMapper.js";

class UpdateRedirectRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private redirectModelProvider: RedirectModelProvider.Interface,
        private updateEntry: UpdateEntryUseCase.Interface,
        private getEntryById: GetEntryByIdUseCase.Interface
    ) {}

    async execute(
        id: string,
        data: RepositoryAbstraction.UpdateData
    ): RepositoryAbstraction.Return {
        const redirectModel = await this.redirectModelProvider.get();
        // First, validate the redirect exists
        const getResult = await this.getEntryById.execute(redirectModel, id);

        if (getResult.isFail()) {
            if (getResult.error.code === "Cms/Entry/NotFound") {
                return Result.fail(new RedirectNotFoundError(id));
            }
            return Result.fail(new RedirectPersistenceError(getResult.error));
        }

        // Update the entry
        const result = await this.updateEntry.execute(redirectModel, id, {
            location: data.location,
            values: data
        });

        if (result.isFail()) {
            if (result.error.code === "Cms/Entry/ValidationError") {
                return Result.fail(new RedirectValidationError(result.error.message));
            }
            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.fail(new RedirectNotFoundError(id));
            }
            return Result.fail(new RedirectPersistenceError(result.error));
        }

        const redirect = EntryToRedirectMapper.toRedirect(result.value);
        return Result.ok(redirect);
    }
}

export const UpdateRedirectRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateRedirectRepositoryImpl,
    dependencies: [RedirectModelProvider, UpdateEntryUseCase, GetEntryByIdUseCase]
});
