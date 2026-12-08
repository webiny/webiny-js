import React from "react";
import { AdminConfig } from "@webiny/app-admin";
import { RegisterFeature } from "@webiny/app-admin";
import { useFeatureFlags } from "@webiny/app-admin";
import { InternalContentEntryEditorConfig } from "@webiny/app-headless-cms/admin/config/contentEntries/index.js";
import { CmsGenerateContentButton } from "~/admin/presentation/CmsContentGeneration/CmsGenerateContentButton.js";
import { CmsGenerateContentDialog } from "~/admin/presentation/CmsContentGeneration/CmsGenerateContentDialog.js";
import { CMS_GENERATE_CONTENT_DIALOG } from "~/admin/presentation/CmsContentGeneration/CmsGenerateContentDialog.js";
import { CmsGenerateContentFeature } from "~/admin/presentation/CmsContentGeneration/feature.js";
import { GenerateEntryContentFeature } from "~/admin/features/generateEntryContent/index.js";

const { Actions } = InternalContentEntryEditorConfig;

export const CmsContentGeneration = () => {
    const featureFlags = useFeatureFlags();

    if (!featureFlags.isEnabled("aiPowerups.cms.entryGeneration")) {
        return null;
    }

    return (
        <>
            <RegisterFeature feature={CmsGenerateContentFeature} />
            <RegisterFeature feature={GenerateEntryContentFeature} />
            <AdminConfig>
                <AdminConfig.Dialog
                    name={CMS_GENERATE_CONTENT_DIALOG}
                    element={<CmsGenerateContentDialog />}
                />
            </AdminConfig>
            <InternalContentEntryEditorConfig>
                <Actions.ButtonAction
                    name={"generateEntryContent"}
                    before={"save"}
                    element={<CmsGenerateContentButton />}
                />
            </InternalContentEntryEditorConfig>
        </>
    );
};
