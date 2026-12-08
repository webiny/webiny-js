import React from "react";
import { AdminConfig } from "@webiny/app-admin";
import { RegisterFeature } from "@webiny/app-admin";
import { AuthorizationRequestsFeature } from "~/admin/features/authorizationRequests/feature.js";
import { BrowserLocationFeature } from "~/admin/features/browser/feature.js";
import { DeviceAuthorizationsFeature } from "~/admin/features/deviceAuthorizations/feature.js";
import { PendingConsentLinkFeature } from "~/admin/features/pendingConsentLink/feature.js";
import { AuthorizeScreen } from "~/admin/presentation/authorize/AuthorizeScreen.js";
import { AuthorizePresenterFeature } from "~/admin/presentation/authorize/feature.js";
import { DeviceScreen } from "~/admin/presentation/device/DeviceScreen.js";
import { DevicePresenterFeature } from "~/admin/presentation/device/feature.js";
import { PendingConsentLinkKeeper } from "~/admin/presentation/pendingConsentLink/PendingConsentLinkKeeper.js";
import { PendingConsentLinkRestorer } from "~/admin/presentation/pendingConsentLink/PendingConsentLinkRestorer.js";
import { SignInNoticePresenterFeature } from "~/admin/presentation/signInNotice/feature.js";
import { SignInNoticeUnderLogo } from "~/admin/presentation/signInNotice/SignInNotice.js";
import { Routes } from "~/admin/routes.js";

const { Route } = AdminConfig;

/**
 * Admin's part of the OAuth authorization server: the consent screen an app's sign-in opens and
 * the Device page a device login points to. Both need a signed-in user, and every
 * signed-in user can reach them: what they grant is the user's own access.
 */
export const Extension = () => {
    return (
        <>
            <RegisterFeature feature={BrowserLocationFeature} />
            <RegisterFeature feature={PendingConsentLinkFeature} />
            <RegisterFeature feature={AuthorizationRequestsFeature} />
            <RegisterFeature feature={DeviceAuthorizationsFeature} />
            <RegisterFeature feature={AuthorizePresenterFeature} />
            <RegisterFeature feature={DevicePresenterFeature} />
            <RegisterFeature feature={SignInNoticePresenterFeature} />

            {/* Before the sign-in. */}
            <PendingConsentLinkKeeper />
            <SignInNoticeUnderLogo />

            {/* After the sign-in. */}
            <AdminConfig>
                <PendingConsentLinkRestorer />
                <Route route={Routes.Authorize} element={<AuthorizeScreen />} />
                <Route route={Routes.Device} element={<DeviceScreen />} />
            </AdminConfig>
        </>
    );
};
