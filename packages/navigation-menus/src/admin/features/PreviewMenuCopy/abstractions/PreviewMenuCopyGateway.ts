import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuCopyPreview } from "~/admin/domain/MenuCopyPreview.js";

export interface IPreviewMenuCopyGateway {
    execute(menuId: string, language: string): Promise<MenuCopyPreview>;
}

export const PreviewMenuCopyGateway = createAbstraction<IPreviewMenuCopyGateway>(
    "NavigationMenus/PreviewMenuCopyGateway"
);

export namespace PreviewMenuCopyGateway {
    export type Interface = IPreviewMenuCopyGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuCopyPreview>;
}
