import { createAbstraction } from "@webiny/feature/api";

export interface CmsEntryFolderExistsParams {
    id: string;
    type: string;
}

export interface ICmsEntryFolderExistsService {
    exists(params: CmsEntryFolderExistsParams): Promise<boolean>;
}

export const CmsEntryFolderExistsService = createAbstraction<ICmsEntryFolderExistsService>(
    "CmsEntryFolderExistsService"
);

export namespace CmsEntryFolderExistsService {
    export type Interface = ICmsEntryFolderExistsService;
    export type Params = CmsEntryFolderExistsParams;
}
