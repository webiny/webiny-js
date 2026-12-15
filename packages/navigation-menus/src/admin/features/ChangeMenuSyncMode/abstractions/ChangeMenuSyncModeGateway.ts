import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuRecordData } from "~/admin/domain/MenuDetails.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";

export interface IChangeMenuSyncModeGateway {
    execute(menuId: string, syncMode: SyncMode): Promise<MenuRecordData>;
}

export const ChangeMenuSyncModeGateway = createAbstraction<IChangeMenuSyncModeGateway>(
    "NavigationMenus/ChangeMenuSyncModeGateway"
);

export namespace ChangeMenuSyncModeGateway {
    export type Interface = IChangeMenuSyncModeGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuRecordData>;
}
