import { createAbstraction } from "@webiny/feature/admin";
import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";

export interface IListMenuRevisionsGateway {
    execute(menuId: string): Promise<MenuRevisionItem[]>;
}

export const ListMenuRevisionsGateway = createAbstraction<IListMenuRevisionsGateway>(
    "NavigationMenus/ListMenuRevisionsGateway"
);

export namespace ListMenuRevisionsGateway {
    export type Interface = IListMenuRevisionsGateway;
}

export interface IListMenuRevisionsUseCase {
    execute(menuId: string): Promise<MenuRevisionItem[]>;
}

export const ListMenuRevisionsUseCase = createAbstraction<IListMenuRevisionsUseCase>(
    "NavigationMenus/ListMenuRevisionsUseCase"
);

export namespace ListMenuRevisionsUseCase {
    export type Interface = IListMenuRevisionsUseCase;
}
