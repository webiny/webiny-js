import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { FolderDto } from "~/admin/domain/FolderDto.js";

export interface IListFolderOptionsGateway {
    execute(type: string): Promise<FolderDto[]>;
}

export const ListFolderOptionsGateway = createAbstraction<IListFolderOptionsGateway>(
    "NavigationMenus/ListFolderOptionsGateway"
);

export namespace ListFolderOptionsGateway {
    export type Interface = IListFolderOptionsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<FolderDto[]>;
}
