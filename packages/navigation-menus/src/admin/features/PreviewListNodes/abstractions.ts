import { createAbstraction } from "@webiny/feature/admin";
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
}

export interface IPreviewListNodesUseCase {
    execute(menuId: string, nodes: EditorNode[]): Promise<ListNodePreview[]>;
}

export const PreviewListNodesUseCase = createAbstraction<IPreviewListNodesUseCase>(
    "NavigationMenus/PreviewListNodesUseCase"
);

export namespace PreviewListNodesUseCase {
    export type Interface = IPreviewListNodesUseCase;
}
