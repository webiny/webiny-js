import { BaseError } from "@webiny/feature/admin";

/*
 * AI chat errors, with ai-powerups' codes. An error the API returns arrives as a `GatewayError`
 * with one of these codes; the admin raises one itself as an instance of its class.
 */

export class AiChatNotFoundError extends BaseError<{ id: string }> {
    override readonly code = "AiPowerUps/AiChat/NotFound" as const;

    public constructor(id: string) {
        super({
            message: `Chat "${id}" was not found.`,
            data: { id }
        });
    }
}
