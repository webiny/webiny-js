import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface ISyncMenuCopyGateway {
    execute(menuId: string): Promise<void>;
}

export const SyncMenuCopyGateway = createAbstraction<ISyncMenuCopyGateway>(
    "NavigationMenus/SyncMenuCopyGateway"
);

export namespace SyncMenuCopyGateway {
    export type Interface = ISyncMenuCopyGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
