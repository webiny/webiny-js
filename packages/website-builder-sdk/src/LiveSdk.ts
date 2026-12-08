import type { GetLayoutParams } from "~/types.js";
import type { GetPageOptions } from "~/types.js";
import type { IContentSdk } from "~/types.js";
import type { IDataProvider } from "~/types.js";
import type { ListPagesOptions } from "~/types.js";
import type { ListPagesResult } from "~/types.js";
import type { PublicLayout } from "~/types.js";
import type { PublicPage } from "~/types.js";
import type { DocumentStoreManager } from "~/DocumentStoreManager.js";
import { documentStoreManager } from "~/DocumentStoreManager.js";

export class LiveSdk implements IContentSdk {
    private dataProvider: IDataProvider;
    private documentStoreManager: DocumentStoreManager;

    constructor(dataProvider: IDataProvider, stores: DocumentStoreManager = documentStoreManager) {
        this.dataProvider = dataProvider;
        this.documentStoreManager = stores;
    }

    async getPage(path: string, options?: GetPageOptions): Promise<PublicPage | null> {
        const page = await this.dataProvider.getPageByPath(path, options);
        if (page) {
            this.documentStoreManager.getStore<PublicPage>(page.properties.id).setDocument(page);
        }
        return page;
    }

    getLayout(params: GetLayoutParams): Promise<PublicLayout | null> {
        return this.dataProvider.getLayoutBySlug(params);
    }

    listPages(options?: ListPagesOptions): Promise<ListPagesResult> {
        return this.dataProvider.listPages(options);
    }
}
