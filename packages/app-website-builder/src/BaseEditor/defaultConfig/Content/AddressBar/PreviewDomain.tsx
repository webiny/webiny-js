import React from "react";
import { PreviewDomainMenu } from "@webiny/frontend-settings/exports/admin.js";

// The preview follows a domain change on its own (`RefreshPreviewOnDomainChange`).
export const PreviewDomain = () => {
    return <PreviewDomainMenu className={"absolute left-0 top-0"} />;
};
