import type { IDataProvider } from "~/types.js";
import type { PublicLayout } from "~/types.js";
import type { PublicRedirect } from "~/types.js";
import type { PublicPage } from "~/types.js";
import type { ActiveExperiment } from "~/experiments/types.js";
import type { VariantContent } from "~/experiments/types.js";

export class NullDataProvider implements IDataProvider {
    getPageById(): Promise<PublicPage | null> {
        return Promise.resolve(null);
    }

    getPageByPath(): Promise<PublicPage | null> {
        return Promise.resolve(null);
    }

    getLayoutBySlug(): Promise<PublicLayout | null> {
        return Promise.resolve(null);
    }

    getPageExperiment(): Promise<ActiveExperiment | null> {
        return Promise.resolve(null);
    }

    getVariantContent(): Promise<VariantContent | null> {
        return Promise.resolve(null);
    }

    getExperimentPaused(): Promise<boolean> {
        return Promise.resolve(false);
    }

    public async listPages() {
        return { data: [], meta: { hasMoreItems: false, totalCount: 0, cursor: null } };
    }

    listRedirects(): Promise<PublicRedirect[]> {
        return Promise.resolve([]);
    }
}
