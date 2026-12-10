import React from "react";
import { useFeatureFlags } from "@webiny/app-admin";

export const Extension = () => {
    const featureFlags = useFeatureFlags();

    /*
     * Mirrors the API gate, so an unlicensed project shows no activity log. The effective flags
     * already combine the licence with the project's own feature flags, the same check
     * `WcpContext.canUseActivityLog()` makes on the API.
     */
    if (!featureFlags.isEnabled("collaboration.activityLog")) {
        return null;
    }

    return <></>;
};
