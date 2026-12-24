import React from "react";
import { RegisterFeature } from "@webiny/app-admin";
import { CmsCompareEntryRevisionsPresentationFeature } from "./feature.js";
import { CmsCompareEntryRevisionsOverlays } from "./CmsCompareEntryRevisionsOverlays.js";
import { CmsCompareModeSummaryButton } from "./CmsCompareModeSummaryButton.js";

export const CmsCompareEntryRevisions = () => {
    return (
        <>
            <RegisterFeature feature={CmsCompareEntryRevisionsPresentationFeature} />
            <CmsCompareEntryRevisionsOverlays />
            <CmsCompareModeSummaryButton />
        </>
    );
};
