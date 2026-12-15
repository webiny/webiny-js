import { ReviewTargetFolderChain } from "~/api/features/review/ReviewTargetFolderChain/index.js";
import { ARTICLE_MODEL } from "./fixtures.js";

export const folderChains = new Map<string, string[]>();

export const folderChainCalls: ReviewTargetFolderChain.Params[] = [];

export interface FolderChainFaults {
    throwNext: boolean;
}

export const folderChainFaults: FolderChainFaults = { throwNext: false };

class FakeReviewTargetFolderChainImpl implements ReviewTargetFolderChain.Interface {
    public canHandle(model: string): boolean {
        return model === ARTICLE_MODEL;
    }

    public async listFolderChainIds(params: ReviewTargetFolderChain.Params): Promise<string[]> {
        folderChainCalls.push({ ...params });
        if (folderChainFaults.throwNext) {
            folderChainFaults.throwNext = false;
            throw new Error("The folder read crashed.");
        }
        return [...(folderChains.get(params.folderId) ?? [params.folderId])];
    }
}

export const FakeReviewTargetFolderChain = ReviewTargetFolderChain.createImplementation({
    implementation: FakeReviewTargetFolderChainImpl,
    dependencies: []
});
