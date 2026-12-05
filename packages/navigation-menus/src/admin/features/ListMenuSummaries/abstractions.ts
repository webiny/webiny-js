import { createAbstraction } from "@webiny/feature/admin";
import type { MenuSummaryList } from "~/admin/domain/MenuSummary.js";

export interface IListMenuSummariesGateway {
    execute(): Promise<MenuSummaryList>;
}

export const ListMenuSummariesGateway = createAbstraction<IListMenuSummariesGateway>(
    "NavigationMenus/ListMenuSummariesGateway"
);

export namespace ListMenuSummariesGateway {
    export type Interface = IListMenuSummariesGateway;
}

export interface IListMenuSummariesUseCase {
    execute(): Promise<MenuSummaryList>;
}

export const ListMenuSummariesUseCase = createAbstraction<IListMenuSummariesUseCase>(
    "NavigationMenus/ListMenuSummariesUseCase"
);

export namespace ListMenuSummariesUseCase {
    export type Interface = IListMenuSummariesUseCase;
}
