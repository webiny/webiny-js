import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuSummaryList } from "~/admin/domain/MenuSummary.js";

export interface IListMenuSummariesGateway {
    execute(): Promise<MenuSummaryList>;
}

export const ListMenuSummariesGateway = createAbstraction<IListMenuSummariesGateway>(
    "NavigationMenus/ListMenuSummariesGateway"
);

export namespace ListMenuSummariesGateway {
    export type Interface = IListMenuSummariesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuSummaryList>;
}
