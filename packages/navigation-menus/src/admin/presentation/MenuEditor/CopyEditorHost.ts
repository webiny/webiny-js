import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeKindResolver } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorNodePatch } from "~/admin/domain/menuTree/EditorTreeEdits.js";
import type { BuildStatusPresenter } from "./BuildStatus/abstractions.js";
import type { MenuEditorVm } from "./abstractions.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import type { MenuWriteError } from "./MenuWriteError.js";

export interface CopyEditorHost {
    readonly vm: MenuEditorVm;
    readonly tree: EditorNode[];
    readonly tombstones: EditorNode[];
    readonly token: MenuEditToken | null;
    readonly notifier: EditorNotifier | null;
    readonly build: BuildStatusPresenter.Interface;
    rootMenuId(): string | null;
    isCopy(): boolean;
    copyItem(): MenuCopyItem | null;
    validationIds(): ReadonlySet<string>;
    nodeBuildIssues(nodeId: string): MenuNodeIssue[];
    kinds(): NodeKindResolver;
    languageLabel(language: string | null): string;
    nodeLabel(node: EditorNode): string;
    shownIds(): ReadonlySet<string> | null;
    select(id: string | null): void;
    reveal(ids: string[]): void;
    patchNodes(ids: string[], patch: EditorNodePatch): void;
    copyChanged(item: MenuCopyItem): void;
    copiesRead(data: MenuCopiesData): void;
    adoptPublish(result: MenuWriteResult): void;
    showWriteError(error: MenuWriteError): void;
}
