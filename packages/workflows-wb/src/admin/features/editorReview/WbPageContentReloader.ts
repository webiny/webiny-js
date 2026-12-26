import type { Editor } from "@webiny/app-website-builder/editorSdk/Editor.js";
import type { GetPageUseCase } from "@webiny/app-website-builder/features/pages/getPage/abstractions.js";
import type { FullPageCache } from "@webiny/app-website-builder/features/pages/shared/abstractions.js";
import { pageToEditorDocument } from "@webiny/app-website-builder/presentation/pages/PageEditor/pageDocument.js";
import type { IReviewContentReloader } from "@webiny/workflows/admin/review/content/IReviewContentReloader.js";
import type { IPageEditorDocument } from "~/admin/Components/PageEditor/pageEditorDocument.js";

export class WbPageContentReloader implements IReviewContentReloader {
    constructor(
        private readonly editor: Editor<IPageEditorDocument>,
        private readonly cache: FullPageCache.Interface,
        private readonly getPage: GetPageUseCase.Interface
    ) {}

    async reload(): Promise<boolean> {
        const document = this.editor.getDocumentState().read();
        const pageId = document.id;

        let loadedSavedOn = document.savedOn;
        let loadedModifiedOn = document.modifiedOn ?? "";
        const cached = this.cache.getItem(item => item.id === pageId);

        if (cached) {
            loadedSavedOn = cached.savedOn;
            loadedModifiedOn = cached.modifiedOn;
        }

        this.cache.removeItems(item => item.id === pageId);

        const result = await this.getPage.execute({ id: pageId });
        if (result.isFail()) {
            throw result.error;
        }
        const page = result.value;

        const sameSavedOn = page.savedOn === loadedSavedOn;
        const sameModifiedOn = page.modifiedOn === loadedModifiedOn;

        if (sameSavedOn && sameModifiedOn) {
            return false;
        }

        const next = pageToEditorDocument(page);

        this.editor.updateDocument(state => {
            state.properties = next.properties;
            state.bindings = next.bindings;
            state.elements = next.elements;
            state.metadata = next.metadata;
            state.extensions = next.extensions;
            state.savedOn = page.savedOn;
            state.modifiedOn = page.modifiedOn;
        });

        return true;
    }
}
