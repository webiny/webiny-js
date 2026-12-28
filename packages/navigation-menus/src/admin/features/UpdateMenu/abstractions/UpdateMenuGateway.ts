import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";

export interface UpdateMenuInput {
    menuId: string;
    token: MenuEditToken;
    title?: string;
    tree: EditorNode[];
    settings?: Record<string, unknown>;
}

export interface IUpdateMenuGateway {
    execute(input: UpdateMenuInput): Promise<MenuWriteResult>;
}

export const UpdateMenuGateway = createAbstraction<IUpdateMenuGateway>(
    "NavigationMenus/UpdateMenuGateway"
);

export namespace UpdateMenuGateway {
    export type Interface = IUpdateMenuGateway;
    export type Params = UpdateMenuInput;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuWriteResult>;
}
