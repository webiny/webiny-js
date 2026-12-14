import { BaseError } from "@webiny/feature/api";

export class CannotDeleteOwnAccountError extends BaseError {
    override readonly code = "Security/AdminUser/CannotDeleteOwnAccount" as const;

    constructor() {
        super({
            message: "You can't delete your own user account."
        });
    }
}
