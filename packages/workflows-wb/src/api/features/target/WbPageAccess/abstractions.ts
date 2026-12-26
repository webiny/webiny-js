import { createAbstraction } from "@webiny/feature/api";
import type { FolderReadRule } from "@webiny/workflows/api/features/identity/FolderReadRule.js";
import type { WbPageTarget } from "../WbPageTargetReader/abstractions.js";

export interface IWbPageAccess {
    canWriteAnyPage(): Promise<boolean>;
    canDeleteAnyPage(): Promise<boolean>;
    canRead(target: WbPageTarget, folderRule?: FolderReadRule): Promise<boolean>;

    canReadInFolder(folderId: string | null, folderRule?: FolderReadRule): Promise<boolean>;
    canWrite(target: WbPageTarget): Promise<boolean>;
    canDelete(target: WbPageTarget): Promise<boolean>;
}

export const WbPageAccess = createAbstraction<IWbPageAccess>("WbPageAccess");

export namespace WbPageAccess {
    export type Interface = IWbPageAccess;
}
