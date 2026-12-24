import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface IRebuildAllMenusGateway {
    execute(): Promise<void>;
}

export const RebuildAllMenusGateway = createAbstraction<IRebuildAllMenusGateway>(
    "NavigationMenus/RebuildAllMenusGateway"
);

export namespace RebuildAllMenusGateway {
    export type Interface = IRebuildAllMenusGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
