import { createAbstraction } from "@webiny/feature/api";

export interface ReviewTargetFolderChainParams {
    model: string;
    folderId: string;
}

export interface IReviewTargetFolderChain {
    canHandle(model: string): boolean;
    listFolderChainIds(params: ReviewTargetFolderChainParams): Promise<string[]>;
}

export const ReviewTargetFolderChain =
    createAbstraction<IReviewTargetFolderChain>("ReviewTargetFolderChain");

export namespace ReviewTargetFolderChain {
    export type Interface = IReviewTargetFolderChain;
    export type Params = ReviewTargetFolderChainParams;
}
