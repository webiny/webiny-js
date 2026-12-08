import { createFeature } from "@webiny/feature/admin";
import { loadingRepositoryFactory } from "@webiny/app-utils";
import { metaRepositoryFactory } from "@webiny/app-utils";
import { pageListCache } from "~/domain/Page/index.js";
import { fullPageCache } from "~/domain/Page/index.js";
import { pageRevisionsCacheFactory } from "~/domain/PageRevision/index.js";
import { PageListCache } from "./abstractions.js";
import { FullPageCache } from "./abstractions.js";
import { PageRevisionsCache } from "./abstractions.js";
import { WbPageLoadingRepository } from "./abstractions.js";
import { WbPageRevisionsLoadingRepository } from "./abstractions.js";
import { WbPageMetaRepository } from "./abstractions.js";

const WB_PAGE_NAMESPACE = "WbPage";
const WB_PAGE_REVISIONS_NAMESPACE = "WbPageRevisions";

export const SharedPageInfrastructureFeature = createFeature({
    name: "WebsiteBuilder/SharedPageInfrastructure",
    register(container) {
        container.registerInstance(PageListCache, pageListCache);
        container.registerInstance(FullPageCache, fullPageCache);
        container.registerInstance(PageRevisionsCache, pageRevisionsCacheFactory.getCache());

        container.registerInstance(
            WbPageLoadingRepository,
            loadingRepositoryFactory.getRepository(WB_PAGE_NAMESPACE)
        );
        container.registerInstance(
            WbPageRevisionsLoadingRepository,
            loadingRepositoryFactory.getRepository(WB_PAGE_REVISIONS_NAMESPACE)
        );

        container.registerInstance(
            WbPageMetaRepository,
            metaRepositoryFactory.getRepository(WB_PAGE_NAMESPACE)
        );
    },
    resolve(container) {
        return {
            fullPageCache: container.resolve(FullPageCache)
        };
    }
});
