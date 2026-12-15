import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { usePage } from "@webiny/app-website-builder/presentation/pages/PageList/hooks/usePage.js";
import { HasPermission } from "@webiny/app-website-builder/presentation/security/HasPermission.js";
import { WbPageStatus } from "@webiny/app-website-builder/constants.js";
import { usePageRowPublishDisabledReason } from "./usePageRowPublishDisabledReason.js";
import { PagePublishBlocked } from "./PagePublishBlocked.js";

export interface PagePublishGateProps {
    element: React.ReactElement | undefined;
}

export const PagePublishGate = createReactiveComponent((props: PagePublishGateProps) => {
    const { page } = usePage();
    const reason = usePageRowPublishDisabledReason();

    if (page.status === WbPageStatus.Published || reason === null) {
        return props.element ?? null;
    }

    return (
        <HasPermission entity={"page"} action={"publish"}>
            <PagePublishBlocked reason={reason} />
        </HasPermission>
    );
});
