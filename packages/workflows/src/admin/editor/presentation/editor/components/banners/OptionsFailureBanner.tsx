import React from "react";
import type { OptionsBannerVm } from "~/admin/editor/presentation/editor/abstractions.js";
import { EditorBanner } from "./EditorBanner.js";

export interface OptionsFailureBannerProps {
    banner: OptionsBannerVm;
    onRetry(): void;
}

export const OptionsFailureBanner = ({ banner, onRetry }: OptionsFailureBannerProps) => {
    return (
        <EditorBanner
            title={null}
            message={banner.message}
            actionLabel="Try again"
            dismissible={false}
            testId="options-banner"
            onAction={onRetry}
        />
    );
};
