import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import { FolderModelProvider } from "~/features/folders/abstractions.js";
import { GetFolderExtensionsFieldsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { FolderExtensionsFieldFilter } from "./abstractions.js";

class GetFolderExtensionsFieldsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private modelProvider: FolderModelProvider.Interface,
        private filters: FolderExtensionsFieldFilter.Interface[]
    ) {}

    async execute(): UseCaseAbstraction.Return {
        let model: CmsModel;
        try {
            model = await this.modelProvider.getModel();
        } catch (error) {
            const gatewayError = GatewayError.from(error);
            return Result.fail(gatewayError);
        }

        const extensionsField = model.fields.find(f => f.fieldId === "extensions");
        const allFields = extensionsField?.settings?.fields || [];

        // Filter to only fields with tags
        const fieldsWithTags = allFields.filter(field => field.tags?.length);

        // Collect all matching fieldIds from all filters
        const matchingFieldIds = new Set<string>();
        this.filters.forEach(filter => {
            const matchedFields = filter.filter(fieldsWithTags);
            matchedFields.forEach(field => matchingFieldIds.add(field.fieldId));
        });

        // Return fields in original order that match any filter
        const fields = fieldsWithTags.filter(field => matchingFieldIds.has(field.fieldId));

        return Result.ok(fields);
    }
}

export const GetFolderExtensionsFieldsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetFolderExtensionsFieldsUseCaseImpl,
    dependencies: [FolderModelProvider, [FolderExtensionsFieldFilter, { multiple: true }]]
});
