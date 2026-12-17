import { createAbstraction } from "@webiny/feature/api";
import type { FolderReadRule } from "@webiny/workflows/api/features/identity/FolderReadRule.js";

export interface IWbPageDeniedFolders {
    listDeniedFolderIds(): Promise<string[]>;
    createFolderReadRule(): Promise<FolderReadRule>;
}

export const WbPageDeniedFolders = createAbstraction<IWbPageDeniedFolders>("WbPageDeniedFolders");

export namespace WbPageDeniedFolders {
    export type Interface = IWbPageDeniedFolders;
}
