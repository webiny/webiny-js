import React from "react";
import type { SaveBannerVm } from "~/admin/editor/presentation/editor/abstractions.js";
import { EditorBanner } from "./EditorBanner.js";

export interface SaveBannerProps {
    banner: SaveBannerVm;
    onReload(): void;
    onRetry(): void;
    onDismiss(): void;
}

export const SaveBanner = ({ banner, onReload, onRetry, onDismiss }: SaveBannerProps) => {
    let actionLabel: string | null = null;
    let onAction = onDismiss;
    if (banner.canReload) {
        actionLabel = "Reload";
        onAction = onReload;
    } else if (banner.canRetry) {
        actionLabel = "Try again";
        onAction = onRetry;
    }

    return (
        <EditorBanner
            title={banner.title}
            message={banner.message}
            actionLabel={actionLabel}
            dismissible={banner.dismissible}
            testId={`${banner.kind}-banner`}
            onAction={onAction}
            onDismiss={onDismiss}
        />
    );
};
