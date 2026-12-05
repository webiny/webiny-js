import { BaseError } from "@webiny/feature/admin";

/** The code of a gateway error that did not come from the API (transport error, no data). */
export const TRANSPORT_ERROR_CODE = "NavigationMenus/GatewayError";

export interface NavigationMenuGatewayErrorInput {
    code: string;
    message: string;
    data: Record<string, unknown> | null;
}

export class NavigationMenuGatewayError extends BaseError<Record<string, unknown> | null> {
    override readonly code: string;

    constructor(input: NavigationMenuGatewayErrorInput) {
        super({ message: input.message, data: input.data });
        this.code = input.code;
    }
}
