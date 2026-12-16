import { BaseError } from "@webiny/feature/api";

export class CmsNavigationEntriesError extends BaseError {
    override readonly code = "NavigationMenusCms/Entry/PersistenceError" as const;

    constructor(error: Error) {
        super({ message: error.message });
    }

    /** Wraps a caught value; a non-`Error` value becomes an `Error` with its string form. */
    static from(error: unknown): CmsNavigationEntriesError {
        const cause = error instanceof Error ? error : new Error(String(error));
        return new CmsNavigationEntriesError(cause);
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
