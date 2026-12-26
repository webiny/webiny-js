import { createFeature } from "@webiny/feature/api";
import { CmsModelGroupService } from "./CmsModelGroupService/CmsModelGroupService.js";
import { CmsEntryTargetReader } from "./CmsEntryTargetReader/CmsEntryTargetReader.js";
import { CmsEntryAccess } from "./CmsEntryAccess/CmsEntryAccess.js";
import { CmsEntryFolderExistsService } from "./CmsEntryFolderExistsService/CmsEntryFolderExistsService.js";
import { CmsEntryDeniedFolders } from "./CmsEntryDeniedFolders/CmsEntryDeniedFolders.js";
import { CmsEntryReviewReadFilter } from "./CmsEntryReviewReadFilter/CmsEntryReviewReadFilter.js";
import { CmsEntryReviewListReadFilterProvider } from "./CmsEntryReviewListReadFilterProvider.js";
import { CmsEntryReviewTargetLoader } from "./CmsEntryReviewTargetLoader.js";
import { CmsEntryReviewTargetSync } from "./CmsEntryReviewTargetSync.js";
import { CmsEntryReviewTargetReadAccess } from "./CmsEntryReviewTargetReadAccess.js";
import { CmsEntryReviewTargetFolderChain } from "./CmsEntryReviewTargetFolderChain.js";
import { CmsEntryReviewTargetEditor } from "./CmsEntryReviewTargetEditor.js";
import { CmsEntryReviewTargetLink } from "./CmsEntryReviewTargetLink.js";
import { WorkflowEntrySystemField } from "./WorkflowEntrySystemField.js";
import { CmsWorkflowModelParser } from "./CmsWorkflowModelParser.js";

export const CmsTargetFeature = createFeature({
    name: "CmsWorkflows/Target",
    register(container) {
        container.register(CmsModelGroupService);
        container.register(CmsEntryTargetReader);
        container.register(CmsEntryAccess);
        container.register(CmsEntryFolderExistsService);
        container.register(CmsEntryDeniedFolders).inContainerScope();
        container.register(CmsEntryReviewReadFilter);
        container.register(CmsEntryReviewListReadFilterProvider);

        container.register(CmsEntryReviewTargetLoader);
        container.register(CmsEntryReviewTargetSync);
        container.register(CmsEntryReviewTargetReadAccess);
        container.register(CmsEntryReviewTargetFolderChain);
        container.register(CmsWorkflowModelParser);

        container.register(CmsEntryReviewTargetEditor);

        container.register(CmsEntryReviewTargetLink);

        container.register(WorkflowEntrySystemField);
    }
});
