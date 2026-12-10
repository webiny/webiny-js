import { Result } from "@webiny/feature/api";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById";
import { GetLatestRevisionByEntryIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId";
import { GetVariantByIdRepository as RepositoryAbstraction } from "./abstractions/GetVariantByIdRepository.js";
import { VariantModelProvider } from "~/domain/variant/abstractions.js";
import type { CmsEntryWbVariantValues } from "~/domain/variant/abstractions.js";
import { EntryToVariantMapper } from "~/domain/variant/EntryToVariantMapper.js";
import { VariantNotFoundError, VariantPersistenceError } from "~/domain/variant/errors.js";

class GetVariantByIdRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private variantModelProvider: VariantModelProvider.Interface,
        private getEntryById: GetEntryByIdUseCase.Interface,
        private getLatestRevision: GetLatestRevisionByEntryIdUseCase.Interface
    ) {}

    async execute(id: string): RepositoryAbstraction.Return {
        const variantModel = await this.variantModelProvider.get();
        const result = id.includes("#")
            ? await this.getEntryById.execute<CmsEntryWbVariantValues>(variantModel, id)
            : await this.getLatestRevision.execute<CmsEntryWbVariantValues>(variantModel, { id });

        if (result.isFail()) {
            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.fail(new VariantNotFoundError(id));
            }
            return Result.fail(new VariantPersistenceError(result.error));
        }

        return Result.ok(EntryToVariantMapper.toVariant(result.value));
    }
}

export const GetVariantByIdRepository = RepositoryAbstraction.createImplementation({
    implementation: GetVariantByIdRepositoryImpl,
    dependencies: [VariantModelProvider, GetEntryByIdUseCase, GetLatestRevisionByEntryIdUseCase]
});
