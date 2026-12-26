import { ReviewTargetFolderChain } from "@webiny/workflows/api/features/review/ReviewTargetFolderChain/index.js";
import { GetFolderRepository } from "@webiny/api-aco/features/folder/GetFolder/abstractions.js";
import { GetAncestorsUseCase } from "@webiny/api-aco/features/folder/GetAncestors/index.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import { WB_PAGE_FOLDER_TYPE } from "~/api/constants.js";

class WbPageReviewTargetFolderChainImpl implements ReviewTargetFolderChain.Interface {
    public constructor(
        private getFolder: GetFolderRepository.Interface,
        private getAncestors: GetAncestorsUseCase.Interface
    ) {}

    public canHandle(model: string): boolean {
        return model === WB_PAGE_NAMESPACE;
    }

    public async listFolderChainIds(params: ReviewTargetFolderChain.Params): Promise<string[]> {
        if (!params.folderId || params.folderId.includes("#")) {
            throw new Error(`"${params.folderId}" is not a valid folder id.`);
        }

        const folder = await this.getFolder.execute(params.folderId);
        if (folder.isFail()) {
            throw folder.error;
        }
        if (folder.value.type !== WB_PAGE_FOLDER_TYPE) {
            throw new Error(`Folder "${params.folderId}" is not a Website Builder page folder.`);
        }

        const ancestors = await this.getAncestors.execute({ folder: folder.value });
        if (ancestors.isFail()) {
            throw ancestors.error;
        }
        return ancestors.value.map(item => item.id);
    }
}

export const WbPageReviewTargetFolderChain = ReviewTargetFolderChain.createImplementation({
    implementation: WbPageReviewTargetFolderChainImpl,
    dependencies: [GetFolderRepository, GetAncestorsUseCase]
});
