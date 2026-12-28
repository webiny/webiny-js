import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";

export interface IListMenuRevisionsGateway {
    execute(menuId: string): Promise<MenuRevisionItem[] | null>;
}

export const ListMenuRevisionsGateway = createAbstraction<IListMenuRevisionsGateway>(
    "NavigationMenus/ListMenuRevisionsGateway"
);

export namespace ListMenuRevisionsGateway {
    export type Interface = IListMenuRevisionsGateway;
    export type Params = string;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuRevisionItem[] | null>;
}
