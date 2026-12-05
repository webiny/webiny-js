import { createAbstraction } from "@webiny/feature/admin";
import type { MenuEditToken, MenuWriteResult } from "~/admin/domain/MenuDetails.js";

export interface IUnpublishMenuGateway {
    execute(menuId: string, token: MenuEditToken): Promise<MenuWriteResult>;
}

export const UnpublishMenuGateway = createAbstraction<IUnpublishMenuGateway>(
    "NavigationMenus/UnpublishMenuGateway"
);

export namespace UnpublishMenuGateway {
    export type Interface = IUnpublishMenuGateway;
}

export interface IUnpublishMenuUseCase {
    execute(menuId: string, token: MenuEditToken): Promise<MenuWriteResult>;
}

export const UnpublishMenuUseCase = createAbstraction<IUnpublishMenuUseCase>(
    "NavigationMenus/UnpublishMenuUseCase"
);

export namespace UnpublishMenuUseCase {
    export type Interface = IUnpublishMenuUseCase;
}
