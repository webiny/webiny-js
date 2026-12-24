import { createAbstraction } from "@webiny/feature/admin";

interface CompareEntryRevisionsResult {
    html: string;
    summary: string;
}

export interface ICmsCompareEntryRevisionsViewModel {
    dialogVisible: boolean;
    comparing: boolean;
    error: string | null;
    result: CompareEntryRevisionsResult | null;
}

export interface ICmsCompareEntryRevisionsPresenter {
    vm: ICmsCompareEntryRevisionsViewModel;
    /** Compares the two given revisions and shows the result in the dialog. */
    compareRevisions(modelId: string, revisionId1: string, revisionId2: string): Promise<void>;
    hideDialog(): void;
}

export const CmsCompareEntryRevisionsPresenter =
    createAbstraction<ICmsCompareEntryRevisionsPresenter>(
        "AiPowerUps/CmsCompareEntryRevisionsPresenter"
    );

export namespace CmsCompareEntryRevisionsPresenter {
    export type Interface = ICmsCompareEntryRevisionsPresenter;
    export type ViewModel = ICmsCompareEntryRevisionsViewModel;
}
