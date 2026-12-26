import { GetFolderRepository } from "@webiny/api-aco/features/folder/GetFolder/abstractions.js";
import { WB_PAGE_FOLDER_TYPE } from "~/api/constants.js";
import { WbPageFolderExistsService as Abstraction } from "./abstractions.js";

const FOLDER_NOT_FOUND = "Aco/Folder/NotFound";

class WbPageFolderExistsServiceImpl implements Abstraction.Interface {
    public constructor(private getFolder: GetFolderRepository.Interface) {}

    public async exists(folderId: string): Promise<boolean> {
        if (!folderId || folderId.includes("#")) {
            return false;
        }
        const folder = await this.getFolder.execute(folderId);
        if (folder.isFail()) {
            if (folder.error.code === FOLDER_NOT_FOUND) {
                return false;
            }
            throw folder.error;
        }
        return folder.value.type === WB_PAGE_FOLDER_TYPE;
    }
}

export const WbPageFolderExistsService = Abstraction.createImplementation({
    implementation: WbPageFolderExistsServiceImpl,
    dependencies: [GetFolderRepository]
});
