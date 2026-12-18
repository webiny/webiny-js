import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { OverlayLoader } from "@webiny/admin-ui";
import type { PreviewConnectionPresenter } from "@webiny/frontend-settings/exports/admin.js";
import { NoFrontendConnected } from "./NoFrontendConnected.js";

interface PreviewStatusOverlayProps {
    connection: PreviewConnectionPresenter.Interface;
    // The editor's own flag: set while the preview loads, cleared once the editor has it.
    showLoading: boolean;
}

// What covers the preview: why there's no frontend, or the loader, or nothing.
export const PreviewStatusOverlay = createReactiveComponent(
    ({ connection, showLoading }: PreviewStatusOverlayProps) => {
        const { message } = connection.vm;

        if (message) {
            return <NoFrontendConnected message={message} onRetry={() => connection.retry()} />;
        }
        if (!showLoading) {
            return null;
        }
        return (
            <OverlayLoader
                size="lg"
                variant="accent"
                text="Loading preview..."
                className={"bg-neutral-base"}
            />
        );
    }
);
