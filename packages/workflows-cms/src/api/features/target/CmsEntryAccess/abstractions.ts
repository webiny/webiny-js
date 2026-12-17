import { createAbstraction } from "@webiny/feature/api";
import type { CmsGroup } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryTarget } from "../CmsEntryTargetReader/abstractions.js";
import type { FolderReadRule } from "@webiny/workflows/api/features/identity/FolderReadRule.js";

export interface CmsEntryFolderReadParams {
    model: CmsModel;
    group: CmsGroup;
    folderId: string | null;
    folderRule?: FolderReadRule;
}

export interface ICmsEntryAccess {
    canRead(target: CmsEntryTarget, folderRule?: FolderReadRule): Promise<boolean>;
    canWrite(target: CmsEntryTarget): Promise<boolean>;
    canDelete(target: CmsEntryTarget): Promise<boolean>;
    canDeleteAnyEntry(namespace: string): Promise<boolean>;
    canReadInFolder(params: CmsEntryFolderReadParams): Promise<boolean>;
}

export const CmsEntryAccess = createAbstraction<ICmsEntryAccess>("CmsEntryAccess");

export namespace CmsEntryAccess {
    export type Interface = ICmsEntryAccess;
    export type FolderReadParams = CmsEntryFolderReadParams;
}
