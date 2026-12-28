import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface IRetryMenuGroupDuplicateGateway {
    execute(groupId: string): Promise<void>;
}

export const RetryMenuGroupDuplicateGateway = createAbstraction<IRetryMenuGroupDuplicateGateway>(
    "NavigationMenus/RetryMenuGroupDuplicateGateway"
);

export namespace RetryMenuGroupDuplicateGateway {
    export type Interface = IRetryMenuGroupDuplicateGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
