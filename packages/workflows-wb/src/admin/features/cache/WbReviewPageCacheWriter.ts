import type { ReviewCacheRef } from "@webiny/workflows/admin/review/cache/IReviewCacheWriter.js";
import { CachedSystemWorkflow } from "@webiny/workflows/admin/review/domain/CachedSystemWorkflow.js";
import type { SystemWorkflowValue } from "@webiny/workflows/admin/review/domain/types.js";
import { Page } from "@webiny/app-website-builder/domain/Page/index.js";
import { FullPageCache } from "@webiny/app-website-builder/features/pages/shared/abstractions.js";
import { PageListCache } from "@webiny/app-website-builder/features/pages/shared/abstractions.js";
import type { WbPageSystem } from "@webiny/app-website-builder/types.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import "~/admin/types.js";
import { ReviewCacheWriter as Abstraction } from "@webiny/workflows/admin/review/cache/abstractions.js";

class WbReviewPageCacheWriterImpl implements Abstraction.Interface {
    constructor(
        private pageListCache: PageListCache.Interface,
        private fullPageCache: FullPageCache.Interface
    ) {}

    canHandle(namespace: string): boolean {
        return namespace === WB_PAGE_NAMESPACE;
    }

    write(ref: ReviewCacheRef, workflow: SystemWorkflowValue | null): void {
        /*
         * Only the revision the review belongs to is updated: a review of an older revision must
         * not mark the latest revision held by the list cache.
         */
        const updatePage = (page: Page): Page => {
            if (page.id !== ref.targetRevisionId) {
                return page;
            }

            const system: WbPageSystem = { ...page.system, workflow };
            return Page.create({ ...page, system });
        };

        const differs = (cache: PageListCache.Interface | FullPageCache.Interface): boolean => {
            const cached = cache.getItem(page => page.id === ref.targetRevisionId);
            if (!cached) {
                return false;
            }
            return !CachedSystemWorkflow.equals(cached.system?.workflow, workflow);
        };

        if (differs(this.pageListCache)) {
            this.pageListCache.updateItems(updatePage);
        }
        if (differs(this.fullPageCache)) {
            this.fullPageCache.updateItems(updatePage);
        }
    }
}

export const WbReviewPageCacheWriter = Abstraction.createImplementation({
    implementation: WbReviewPageCacheWriterImpl,
    dependencies: [PageListCache, FullPageCache]
});
