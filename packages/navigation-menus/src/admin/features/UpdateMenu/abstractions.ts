import { createAbstraction } from "@webiny/feature/admin";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { MenuEditToken, MenuWriteResult } from "~/admin/domain/MenuDetails.js";

export interface UpdateMenuInput {
    menuId: string;
    token: MenuEditToken;
    tree: EditorNode[];
}

export interface IUpdateMenuGateway {
    execute(input: UpdateMenuInput): Promise<MenuWriteResult>;
}

export const UpdateMenuGateway = createAbstraction<IUpdateMenuGateway>(
    "NavigationMenus/UpdateMenuGateway"
);

export namespace UpdateMenuGateway {
    export type Interface = IUpdateMenuGateway;
}

export interface IUpdateMenuUseCase {
    execute(input: UpdateMenuInput): Promise<MenuWriteResult>;
}

export const UpdateMenuUseCase = createAbstraction<IUpdateMenuUseCase>(
    "NavigationMenus/UpdateMenuUseCase"
);

export namespace UpdateMenuUseCase {
    export type Interface = IUpdateMenuUseCase;
}
