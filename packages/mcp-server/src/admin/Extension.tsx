import React from "react";
import { AdminConfig, RegisterFeature, useFeatureFlags } from "@webiny/app-admin";
import { SignInLinkPath } from "@webiny/oauth/admin/index.js";
import { UploadPagePath } from "~/shared/UploadPagePath.js";
import { FileUploadRequestsFeature } from "~/admin/features/fileUploadRequests/feature.js";
import { FileUploadFeature } from "~/admin/features/fileUpload/feature.js";
import { UploadPagePresenterFeature } from "~/admin/presentation/upload/feature.js";
import { UploadPageScreen } from "~/admin/presentation/upload/UploadPageScreen.js";
import { Routes } from "~/admin/routes.js";

const { Route } = AdminConfig;

/**
 * Admin's part of the MCP server: the page an agent's `requestFileUpload` link opens, where the
 * person uploads the file the agent asked for.
 *
 * Gated here, on render, like AI Power-Ups: with `aiPowerups.mcp` off nothing is registered, so the
 * link leads nowhere. Mounted after OAuth's extension, whose sign-in keeper it adds its page to.
 */
export const Extension = () => {
    const featureFlags = useFeatureFlags();
    if (!featureFlags.isEnabled("aiPowerups.mcp")) {
        return null;
    }

    return (
        <>
            <RegisterFeature feature={FileUploadRequestsFeature} />
            <RegisterFeature feature={FileUploadFeature} />
            <RegisterFeature feature={UploadPagePresenterFeature} />

            {/* Before the sign-in: a signed-out person signs in, then lands back on the page. */}
            <SignInLinkPath
                path={UploadPagePath.PREFIX}
                title={"An app is waiting for a file from you"}
                description={"Sign in to upload it. You'll see which app asked for it next."}
            />

            {/* After the sign-in. */}
            <AdminConfig>
                <Route route={Routes.Upload} element={<UploadPageScreen />} />
            </AdminConfig>
        </>
    );
};
