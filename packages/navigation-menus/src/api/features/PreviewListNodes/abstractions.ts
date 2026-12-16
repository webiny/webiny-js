import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationNodeQueryError } from "~/api/contracts/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationIssue } from "~/api/domain/errors.js";

/**
 * Hidden nodes are previewed (the preview shows what the node would generate once shown).
 * Nodes excluded from sync (tombstones) are not expanded and carry an `excludedFromSync` issue.
 */
export interface PreviewListNodesInput {
    /** With a menu id, the menu's latest saved settings and language apply; `language` is ignored. */
    menuId?: string;
    language?: string;
    nodes: NavigationMenuNode[];
}

/** "noUrl": the type gave no URL; "unsafeUrl": the URL failed `NodeUrl.resolve`. */
export type ListPreviewUrlReason = "noUrl" | "unsafeUrl";

export interface ListPreviewNode {
    key: string;
    title: string;
    url: string | null;
    path: string | null;
    reason: ListPreviewUrlReason | null;
}

export interface ListNodePreview {
    nodeId: string;
    /** In expand order; empty or repeated keys are skipped. */
    nodes: ListPreviewNode[];
    totalCount: number | null;
    queryError: NavigationNodeQueryError | null;
    /** Validator issues of this node, plus type issues; a node with issues is not expanded. */
    issues: NavigationMenuValidationIssue[];
}

type IPreviewListNodesError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IPreviewListNodesUseCase {
    execute(
        input: PreviewListNodesInput
    ): Promise<Result<ListNodePreview[], IPreviewListNodesError>>;
}

export const PreviewListNodesUseCase = createAbstraction<IPreviewListNodesUseCase>(
    "NavigationMenus/PreviewListNodesUseCase"
);

export namespace PreviewListNodesUseCase {
    export type Interface = IPreviewListNodesUseCase;
    export type Input = PreviewListNodesInput;
    export type Output = ListNodePreview[];
    export type Error = IPreviewListNodesError;
}
