import { createAbstraction } from "@webiny/feature/api";
import type { FolderReadRule } from "@webiny/workflows/api/features/identity/FolderReadRule.js";

export interface ICmsEntryDeniedFolders {
    listDeniedFolderIds(modelIds: string[]): Promise<string[]>;
    createFolderReadRule(modelIds: string[]): Promise<FolderReadRule>;
}

export const CmsEntryDeniedFolders =
    createAbstraction<ICmsEntryDeniedFolders>("CmsEntryDeniedFolders");

export namespace CmsEntryDeniedFolders {
    export type Interface = ICmsEntryDeniedFolders;
}
