import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { PendingConsentLinkFeature } from "~/admin/features/pendingConsentLink/feature.js";

/**
 * Mounted with the extension, so it runs when Admin loads, before the IdP's login screen can
 * redirect away: a consent link Admin was opened on is kept for after the sign-in.
 */
export const PendingConsentLinkKeeper = () => {
    const { keep } = useFeature(PendingConsentLinkFeature);

    useEffect(() => {
        // Nothing to show when it fails: the person signs in and lands on the home page.
        keep.execute();
    }, []);

    return null;
};
