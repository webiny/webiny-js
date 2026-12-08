import { computed } from "mobx";
import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { type EditorPage } from "@webiny/website-builder-sdk";
import { GlobalComponentLanguage } from "@webiny/website-builder-sdk";
import type { Page } from "~/domain/Page/index.js";
import { GetSettingsUseCase } from "~/features/settings/getSettings/abstractions/index.js";
import { GetPageUseCase } from "~/features/pages/getPage/abstractions.js";
import { GetPageLayoutUseCase } from "~/features/layouts/getPageLayout/index.js";
import { ListGlobalComponentsUseCase } from "~/features/globals/listGlobalComponents/index.js";
import { PageGlobalComponentsPresenter } from "./GlobalComponents/abstractions.js";
import { PageEditorPresenter as PresenterAbstraction } from "./abstractions.js";

const getPageDataFromPage = (page: Page): EditorPage => {
    return {
        ...page,
        id: page.id,
        version: page.version,
        status: page.status,
        location: page.location,
        properties: page.properties as EditorPage["properties"],
        bindings: page.bindings,
        elements: page.elements,
        metadata: page.metadata,
        state: {}
    };
};

const getErrorMessage = (error: { message?: string }) => {
    return error.message || "Could not load the page.";
};

class PageEditorPresenterImpl implements PresenterAbstraction.Interface {
    private page: EditorPage | null = null;
    private error: string | null = null;
    // The page being loaded: a load for another page finishing later is ignored.
    private loadingId: string | null = null;

    constructor(
        private getSettings: GetSettingsUseCase.Interface,
        private getPage: GetPageUseCase.Interface,
        private getPageLayout: GetPageLayoutUseCase.Interface,
        private listGlobalComponents: ListGlobalComponentsUseCase.Interface,
        private globalComponents: PageGlobalComponentsPresenter.Interface
    ) {
        makeAutoObservable<
            PageEditorPresenterImpl,
            | "page"
            | "getSettings"
            | "getPage"
            | "getPageLayout"
            | "listGlobalComponents"
            | "globalComponents"
        >(
            this,
            {
                vm: computed,
                page: observableRef,
                getSettings: false,
                getPage: false,
                getPageLayout: false,
                listGlobalComponents: false,
                globalComponents: false
            },
            { autoBind: true }
        );
    }

    get vm(): PresenterAbstraction.ViewModel {
        return {
            loading: !this.page && !this.error,
            error: this.error,
            page: this.page
        };
    }

    async load(id: string) {
        this.loadingId = id;
        this.page = null;
        this.error = null;

        const [settingsResult, pageResult] = await Promise.all([
            this.getSettings.execute(),
            this.loadPage(id)
        ]);

        runInAction(() => {
            if (this.loadingId !== id) {
                return;
            }
            if (settingsResult.isFail()) {
                this.error = getErrorMessage(settingsResult.error);
                return;
            }
            if (pageResult.isFail()) {
                this.error = getErrorMessage(pageResult.error);
                return;
            }
            this.page = pageResult.value;
        });
    }

    private async loadPage(id: string) {
        const result = await this.getPage.execute({ id });
        if (result.isFail()) {
            return Result.fail(result.error);
        }
        // Composing runs over stored elements and bindings: a malformed page throws here.
        try {
            return Result.ok(await this.compose(getPageDataFromPage(result.value)));
        } catch (error) {
            return Result.fail(error instanceof Error ? error : new Error());
        }
    }

    private async compose(page: EditorPage) {
        // The page may come from the cache, with the layout as it was then: its published version
        // may have changed since. If it can't be loaded, the page opens with the layout it came with.
        const layoutId = page.properties.layout;
        if (layoutId) {
            const layoutResult = await this.getPageLayout.execute(
                layoutId,
                page.properties.language || null
            );
            if (layoutResult.isOk()) {
                const layout = layoutResult.value;
                page.layout = {
                    id: layout.id,
                    entryId: layout.entryId,
                    properties: layout.properties,
                    elements: layout.elements,
                    bindings: layout.bindings
                };
            } else if (layoutResult.error.is("WebsiteBuilder/Layout/NotFound")) {
                // No published layout renders the page.
                page.layout = null;
            }
        }
        // The global components in the page's language, or else "default". If they can't be
        // loaded, the page opens with their manifest defaults, and they can't be saved.
        const recordsResult = await this.listGlobalComponents.execute({
            language: GlobalComponentLanguage.from(page.properties.language).toString(),
            fallback: true
        });
        const records = recordsResult.isOk() ? recordsResult.value : null;

        return this.globalComponents.prepare(page, records);
    }
}

export const PageEditorPresenterRegistration = PresenterAbstraction.createImplementation({
    implementation: PageEditorPresenterImpl,
    dependencies: [
        GetSettingsUseCase,
        GetPageUseCase,
        GetPageLayoutUseCase,
        ListGlobalComponentsUseCase,
        PageGlobalComponentsPresenter
    ]
});
