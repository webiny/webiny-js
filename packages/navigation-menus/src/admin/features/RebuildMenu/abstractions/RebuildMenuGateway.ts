import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface IRebuildMenuGateway {
    execute(menuId: string): Promise<boolean>;
}

export const RebuildMenuGateway = createAbstraction<IRebuildMenuGateway>(
    "NavigationMenus/RebuildMenuGateway"
);

export namespace RebuildMenuGateway {
    export type Interface = IRebuildMenuGateway;
    export type Params = string;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<boolean>;
}
