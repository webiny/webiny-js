import { createAbstraction } from "@webiny/feature/api";

export interface IWbPageFolderExistsService {
    exists(folderId: string): Promise<boolean>;
}

export const WbPageFolderExistsService = createAbstraction<IWbPageFolderExistsService>(
    "WbPageFolderExistsService"
);

export namespace WbPageFolderExistsService {
    export type Interface = IWbPageFolderExistsService;
}
