import React from "react";
import { CopyButton } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";
import { useToast } from "@webiny/admin-ui";
import { usePreviewLink } from "./usePreviewLink.js";

export const PreviewInNewTab = () => {
    const link = usePreviewLink();
    const { showToast } = useToast();

    const confirmClipboard = () => {
        showToast({
            title: "Preview link copied to clipboard!"
        });
    };

    return (
        <Tooltip
            content={<Text size="md">Copy preview link</Text>}
            side="bottom"
            trigger={
                <CopyButton
                    size="md"
                    value={link}
                    onCopy={confirmClipboard}
                    variant={"ghost"}
                    // No link while the preview URL is being prepared, or when that failed.
                    disabled={!link}
                />
            }
        />
    );
};
