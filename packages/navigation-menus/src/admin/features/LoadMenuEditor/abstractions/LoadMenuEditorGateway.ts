import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";

/** The three fields of the editor's load document, as the API answers them. */
export interface LoadMenuEditorDto {
    menu: MenuDetails | null;
    copies: MenuCopiesData | null;
    buildStatus: MenuBuildStatus | null;
}

export interface ILoadMenuEditorGateway {
    execute(menuId: string, revision: string): Promise<LoadMenuEditorDto>;
}

export const LoadMenuEditorGateway = createAbstraction<ILoadMenuEditorGateway>(
    "NavigationMenus/LoadMenuEditorGateway"
);

export namespace LoadMenuEditorGateway {
    export type Interface = ILoadMenuEditorGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<LoadMenuEditorDto>;
}
