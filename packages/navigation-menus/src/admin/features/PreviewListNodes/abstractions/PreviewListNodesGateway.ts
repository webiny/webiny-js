import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";

export interface IPreviewListNodesGateway {
    execute(menuId: string, nodes: EditorNode[]): Promise<ListNodePreview[]>;
}

export const PreviewListNodesGateway = createAbstraction<IPreviewListNodesGateway>(
    "NavigationMenus/PreviewListNodesGateway"
);

export namespace PreviewListNodesGateway {
    export type Interface = IPreviewListNodesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ListNodePreview[]>;
}
