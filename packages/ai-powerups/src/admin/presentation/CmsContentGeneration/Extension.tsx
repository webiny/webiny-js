import React from "react";
import { RegisterFeature, useFeatureFlags } from "@webiny/app-admin";
import { CmsGenerateContentFeature } from "~/admin/presentation/CmsContentGeneration/feature.js";
import { GenerateEntryContentFeature } from "~/admin/features/generateEntryContent/index.js";

/**
 * Registers the content generation features. The AI entry wizard (`CmsEntryWizard`) uses them
 * when a new entry is created.
 */
export const CmsContentGeneration = () => {
    const featureFlags = useFeatureFlags();

    if (!featureFlags.isEnabled("aiPowerups.cms.entryGeneration")) {
        return null;
    }

    return (
        <>
            <RegisterFeature feature={CmsGenerateContentFeature} />
            <RegisterFeature feature={GenerateEntryContentFeature} />
        </>
    );
};
