import type { GetLayoutParams } from "~/types.js";
import type { IContentSdk } from "~/types.js";
import type { IDataProvider } from "~/types.js";
import type { ListPagesOptions } from "~/types.js";
import type { ListPagesResult } from "~/types.js";
import type { PublicLayout } from "~/types.js";
import type { PublicPage } from "~/types.js";
import { PreviewDocument } from "~/PreviewDocument.js";
import { environment } from "./Environment.js";
import type { HeadersProvider } from "./headersProvider.js";

export class PreviewSdk implements IContentSdk {
    private liveSdk: IContentSdk;
    private dataProvider: IDataProvider;
    private previewParams: string | undefined;
    private headersProvider: HeadersProvider | undefined;

    constructor(
        dataProvider: IDataProvider,
        liveSdk: IContentSdk,
        previewParams?: string,
        headersProvider?: HeadersProvider
    ) {
        this.liveSdk = liveSdk;
        this.dataProvider = dataProvider;
        this.previewParams = previewParams;
        this.headersProvider = headersProvider;
    }

    async getPage(path: string): Promise<PublicPage | null> {
        let previewDocument: PreviewDocument;

        if (this.previewParams) {
            // Params were passed directly via init config (server-side SSR path).
            previewDocument = PreviewDocument.createFromParams(this.previewParams);
        } else if (environment.isClient()) {
            previewDocument = PreviewDocument.createFromWindow();
        } else {
            previewDocument = await PreviewDocument.createFromHeaders(this.headersProvider);
        }

        if (!previewDocument.matches({ type: "page", path })) {
            return this.liveSdk.getPage(path);
        }
        return this.dataProvider.getPageById(previewDocument.getId());
    }

    // A previewed page or entry renders in the published layout.
    getLayout(params: GetLayoutParams): Promise<PublicLayout | null> {
        return this.liveSdk.getLayout(params);
    }

    async listPages(options?: ListPagesOptions): Promise<ListPagesResult> {
        return this.liveSdk.listPages(options);
    }
}
