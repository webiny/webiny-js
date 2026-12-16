import type { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { EntryValidationError } from "@webiny/api-headless-cms/domain/contentEntry/errors.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { UpdateCmsEntryOptionsInput } from "@webiny/api-headless-cms/types/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";

export interface UpdateEntryValidationItem {
    fieldId: string;
    parents: string[];
    error: unknown;
}

export interface UpdateEntryFaults {
    throwing: boolean;
    validationData: UpdateEntryValidationItem[] | null;
}

export const updateEntryFaults: UpdateEntryFaults = { throwing: false, validationData: null };

class FailingUpdateEntry implements UpdateEntryUseCase.Interface {
    public constructor(private decoratee: UpdateEntryUseCase.Interface) {}

    public async execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        id: string,
        input: UpdateEntryUseCase.Input<T>,
        options?: UpdateCmsEntryOptionsInput
    ): UpdateEntryUseCase.Return<T> {
        if (updateEntryFaults.throwing) {
            throw new Error("Storage is down.");
        }
        if (updateEntryFaults.validationData) {
            return Result.fail(
                new EntryValidationError("Validation failed.", updateEntryFaults.validationData)
            );
        }
        return this.decoratee.execute<T>(model, id, input, options);
    }
}

export const failUpdateEntry = (container: Container) => {
    container.registerDecorator(
        UpdateEntryUseCase.createDecorator({ decorator: FailingUpdateEntry, dependencies: [] })
    );
};
