import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";

export interface CreateMenuCopyInput {
    menuId: string;
    language: string;
    syncMode: SyncMode;
}

export interface CreatedMenuCopy {
    menuId: string;
}

export interface ICreateMenuCopyGateway {
    execute(input: CreateMenuCopyInput): Promise<CreatedMenuCopy>;
}

export const CreateMenuCopyGateway = createAbstraction<ICreateMenuCopyGateway>(
    "NavigationMenus/CreateMenuCopyGateway"
);

export namespace CreateMenuCopyGateway {
    export type Interface = ICreateMenuCopyGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CreatedMenuCopy>;
}
