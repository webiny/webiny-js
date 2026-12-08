import { computed } from "mobx";
import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { SearchContentEntriesUseCase } from "~/features/contentEntry/searchContentEntries/abstractions.js";
import { RefSimplePresenter as Abstraction } from "./abstractions.js";
import { type IRefSimplePresenterInitConfig } from "./abstractions.js";
import { type IRefSimpleViewModel } from "./abstractions.js";
import { type IRefSimpleEntry } from "./abstractions.js";

class RefSimplePresenterImpl implements Abstraction.Interface {
    private loading = false;
    private entries: IRefSimpleEntry[] = [];

    constructor(private searchContentEntriesUseCase: SearchContentEntriesUseCase.Interface) {
        makeAutoObservable<RefSimplePresenterImpl, "searchContentEntriesUseCase">(this, {
            searchContentEntriesUseCase: false,
            vm: computed
        });
    }

    get vm(): IRefSimpleViewModel {
        return {
            loading: this.loading,
            entries: this.entries
        };
    }

    async init(config: IRefSimplePresenterInitConfig): Promise<void> {
        this.loading = true;
        const result = await this.searchContentEntriesUseCase.execute({
            modelIds: config.modelIds
        });

        runInAction(() => {
            this.loading = false;
            if (result.isOk()) {
                this.entries = result.value.data.map(entry => ({
                    id: entry.id,
                    entryId: entry.entryId,
                    title: entry.title,
                    modelId: entry.model.modelId
                }));
            }
        });

        if (result.isFail()) {
            throw result.error;
        }
    }

    dispose(): void {
        // Cleanup if needed
    }
}

export const RefSimplePresenter = Abstraction.createImplementation({
    implementation: RefSimplePresenterImpl,
    dependencies: [SearchContentEntriesUseCase]
});
