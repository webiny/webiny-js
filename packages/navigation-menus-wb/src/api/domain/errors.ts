import { BaseError } from "@webiny/feature/api";

export class WbNavigationPagesError extends BaseError {
    override readonly code = "NavigationMenusWb/Page/PersistenceError" as const;

    constructor(error: Error) {
        super({ message: error.message });
    }
}

export class WbNavigationPagesValidationError extends BaseError {
    override readonly code = "NavigationMenusWb/Page/ValidationError" as const;

    constructor(message: string) {
        super({ message });
    }
}
