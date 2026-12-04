import { BaseError } from "@webiny/feature/api";

export class CmsNavigationEntriesError extends BaseError {
    override readonly code = "NavigationMenusCms/Entries/PersistenceError" as const;

    constructor(error: Error) {
        super({ message: error.message });
    }
}

export interface CmsNavigationModelNotFoundErrorData {
    modelId: string;
}

export class CmsNavigationModelNotFoundError extends BaseError<CmsNavigationModelNotFoundErrorData> {
    override readonly code = "NavigationMenusCms/Model/NotFound" as const;

    constructor(modelId: string) {
        super({
            message: `Model "${modelId}" was not found or cannot be used in navigation menus.`,
            data: { modelId }
        });
    }
}
