import React from "react";
import { Icon } from "@webiny/admin-ui";
import { WB_PAGE_APP as WB_PAGE_FOLDER_TYPE } from "@webiny/app-website-builder/constants.js";
import { ReactComponent as PagesIcon } from "@webiny/icons/web.svg";
import { WbReviewContentAdapter } from "~/admin/features/gateway/WbReviewContentAdapter/abstractions.js";
import { WbWorkflowEditorAppAdapter as AdapterAbstraction } from "./abstractions.js";

class WbWorkflowEditorAppAdapterImpl implements AdapterAbstraction.Interface {
    public readonly appKind = "wb";
    public readonly panelLabel = "Website Builder";
    public readonly appliesToLabel = "Website Builder";

    constructor(public readonly contentAdapter: WbReviewContentAdapter.Interface) {}

    async init(): Promise<void> {}

    renderModelIcon(): React.ReactNode {
        return <Icon icon={<PagesIcon />} label="Pages" size="sm" color="neutral-light" />;
    }

    getFolderType(): string {
        return WB_PAGE_FOLDER_TYPE;
    }
}

export const WbWorkflowEditorAppAdapter = AdapterAbstraction.createImplementation({
    implementation: WbWorkflowEditorAppAdapterImpl,
    dependencies: [WbReviewContentAdapter]
});
