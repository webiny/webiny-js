import type { IContentSdk } from "./types.js";
import type { ListPagesResult } from "./types.js";
import type { PublicRedirect } from "./types.js";
import type { ResolvedComponent } from "./types.js";
import type { PublicLayout } from "./types.js";
import type { PublicPage } from "./types.js";

export class NullSdk implements IContentSdk {
    async getPage(): Promise<PublicPage | null> {
        return null;
    }

    async getLayout(): Promise<PublicLayout | null> {
        return null;
    }

    listPages(): Promise<ListPagesResult> {
        return Promise.resolve({
            data: [],
            meta: { hasMoreItems: false, totalCount: 0, cursor: null }
        });
    }

    listRedirects(): Promise<PublicRedirect[]> {
        return Promise.resolve([]);
    }

    registerComponent(): void {}

    resolveElement(): ResolvedComponent[] | null {
        return null;
    }
}
