import { createFeature } from "@webiny/feature/api";
import { WbPageTargetReader } from "./WbPageTargetReader/WbPageTargetReader.js";
import { WbPageAccess } from "./WbPageAccess/WbPageAccess.js";
import { WbPageFolderExistsService } from "./WbPageFolderExistsService/WbPageFolderExistsService.js";
import { WbPageDeniedFolders } from "./WbPageDeniedFolders/WbPageDeniedFolders.js";
import { WbPageReviewReadFilter } from "./WbPageReviewReadFilter/WbPageReviewReadFilter.js";
import { WbPageReviewListReadFilterProvider } from "./WbPageReviewListReadFilterProvider.js";
import { WbPageReviewTargetLoader } from "./WbPageReviewTargetLoader.js";
import { WbPageReviewTargetSync } from "./WbPageReviewTargetSync.js";
import { WbPageReviewTargetReadAccess } from "./WbPageReviewTargetReadAccess.js";
import { WbPageReviewTargetFolderChain } from "./WbPageReviewTargetFolderChain.js";
import { WbPageReviewTargetEditor } from "./WbPageReviewTargetEditor.js";
import { WbPageReviewTargetLink } from "./WbPageReviewTargetLink.js";
import { WbWorkflowModelParser } from "./WbWorkflowModelParser.js";

export const WbTargetFeature = createFeature({
    name: "WebsiteBuilderWorkflows/Target",
    register(container) {
        container.register(WbPageTargetReader);
        container.register(WbPageAccess);
        container.register(WbPageFolderExistsService);
        container.register(WbPageDeniedFolders).inContainerScope();
        container.register(WbPageReviewReadFilter);
        container.register(WbPageReviewListReadFilterProvider);

        container.register(WbPageReviewTargetLoader);
        container.register(WbPageReviewTargetSync);
        container.register(WbPageReviewTargetReadAccess);
        container.register(WbPageReviewTargetFolderChain);
        container.register(WbWorkflowModelParser);

        container.register(WbPageReviewTargetEditor);

        container.register(WbPageReviewTargetLink);
    }
});
