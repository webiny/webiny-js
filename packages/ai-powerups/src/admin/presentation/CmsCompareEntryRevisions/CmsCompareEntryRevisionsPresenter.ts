import { computed, makeAutoObservable, runInAction } from "mobx";
import { CompareEntryRevisionsUseCase } from "~/admin/features/compareEntryRevisions/abstractions.js";
import { CmsCompareEntryRevisionsPresenter } from "./abstractions.js";
import type { ICmsCompareEntryRevisionsViewModel } from "./abstractions.js";

class CmsCompareEntryRevisionsPresenterImpl implements CmsCompareEntryRevisionsPresenter.Interface {
    private dialogVisible = false;
    private comparing = false;
    private error: string | null = null;
    private result: { html: string; summary: string } | null = null;

    constructor(private useCase: CompareEntryRevisionsUseCase.Interface) {
        makeAutoObservable<CmsCompareEntryRevisionsPresenterImpl, "useCase">(this, {
            useCase: false,
            vm: computed
        });
    }

    get vm(): ICmsCompareEntryRevisionsViewModel {
        return {
            dialogVisible: this.dialogVisible,
            comparing: this.comparing,
            error: this.error,
            result: this.result
        };
    }

    async compareRevisions(
        modelId: string,
        revisionId1: string,
        revisionId2: string
    ): Promise<void> {
        this.dialogVisible = true;
        this.comparing = true;
        this.error = null;
        this.result = null;

        const result = await this.useCase.execute({ modelId, revisionId1, revisionId2 });

        runInAction(() => {
            this.comparing = false;
            if (result.isFail()) {
                this.error = result.error.message || "Failed to compare revisions";
                return;
            }
            this.result = result.value;
        });
    }

    hideDialog(): void {
        this.dialogVisible = false;
        this.result = null;
        this.error = null;
    }
}

export const CmsCompareEntryRevisionsPresenterImplementation =
    CmsCompareEntryRevisionsPresenter.createImplementation({
        implementation: CmsCompareEntryRevisionsPresenterImpl,
        dependencies: [CompareEntryRevisionsUseCase]
    });
