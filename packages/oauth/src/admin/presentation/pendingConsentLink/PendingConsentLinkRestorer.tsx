import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { PendingConsentLinkFeature } from "~/admin/features/pendingConsentLink/feature.js";

/**
 * Mounted inside `AdminConfig`, which renders only once the person is signed in: reopens the
 * consent link kept before the sign-in.
 */
export const PendingConsentLinkRestorer = () => {
    const { restore } = useFeature(PendingConsentLinkFeature);

    useEffect(() => {
        // Nothing to show when it fails: Admin stays where the sign-in landed.
        restore.execute();
    }, []);

    return null;
};
