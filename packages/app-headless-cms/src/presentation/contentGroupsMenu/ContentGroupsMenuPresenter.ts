import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { computed } from "mobx";
import { ListModelGroupsUseCase } from "~/features/modelGroup/listModelGroups/abstractions.js";
import { ModelGroupsCache } from "~/features/modelGroup/abstractions.js";
import { ContentGroupsMenuPresenter as Abstraction } from "./abstractions.js";
import { type IContentGroupsMenuPresenter } from "./abstractions.js";
import { type IContentGroupsMenuPresenterViewModel } from "./abstractions.js";

class ContentGroupsMenuPresenterImpl implements IContentGroupsMenuPresenter {
    private loading = true;

    constructor(
        private listModelGroupsUseCase: ListModelGroupsUseCase.Interface,
        private cache: ModelGroupsCache.Interface
    ) {
        makeAutoObservable<ContentGroupsMenuPresenterImpl, "listModelGroupsUseCase" | "cache">(
            this,
            {
                listModelGroupsUseCase: false,
                cache: false,
                vm: computed
            }
        );
    }

    get vm(): IContentGroupsMenuPresenterViewModel {
        return {
            loading: this.loading,
            groups: this.cache.getItems()
        };
    }

    async init(): Promise<void> {
        try {
            await this.listModelGroupsUseCase.execute();
        } finally {
            runInAction(() => {
                this.loading = false;
            });
        }
    }
}

export const ContentGroupsMenuPresenter = Abstraction.createImplementation({
    implementation: ContentGroupsMenuPresenterImpl,
    dependencies: [ListModelGroupsUseCase, ModelGroupsCache]
});
