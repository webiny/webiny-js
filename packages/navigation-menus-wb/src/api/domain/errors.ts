import { BaseError } from "@webiny/feature/api";

export class WbNavigationPagesError extends BaseError {
    override readonly code = "NavigationMenusWb/Page/PersistenceError" as const;

    constructor(error: Error) {
        super({ message: error.message });
    }
}
