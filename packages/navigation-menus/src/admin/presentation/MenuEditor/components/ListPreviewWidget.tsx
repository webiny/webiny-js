import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Widget } from "@webiny/admin-ui";
import { ReactComponent as VisibilityIcon } from "@webiny/icons/visibility.svg";
import { ReactComponent as RefreshIcon } from "@webiny/icons/refresh.svg";
import { ListPreviewDialog } from "./ListPreviewDialog.js";
import { PreviewBody } from "./PreviewBody.js";
import type { ListPreviewPresenter } from "~/admin/presentation/MenuEditor/ListPreview/abstractions.js";
import { PreviewRowCount } from "~/admin/presentation/MenuEditor/ListPreview/PreviewRowCount.js";

const TITLE = "Preview";
const ICON_LABEL = "Preview icon";
const REFRESH_LABEL = "Refresh preview";
const LOAD_TEXT = "Load preview";
const IDLE_TEXT = "Load the preview to see what this list returns now.";
export interface ListPreviewWidgetProps {
    preview: ListPreviewPresenter.Interface;
    /** An unconfirmed rule-invalid state: its Alert action loads the preview instead. */
    hideLoad: boolean;
}

export const ListPreviewWidget = createReactiveComponent(
    ({ preview, hideLoad }: ListPreviewWidgetProps) => {
        const { vm } = preview;
        if (!vm.visible) {
            return null;
        }
        // Nothing loads until the user asks.
        if (!vm.requested) {
            return (
                <Widget
                    variant={"base"}
                    outline
                    padding={"sm"}
                    title={TITLE}
                    icon={<Widget.Icon icon={<VisibilityIcon />} label={ICON_LABEL} />}
                    description={IDLE_TEXT}
                >
                    {hideLoad ? null : (
                        <Button
                            variant={"secondary"}
                            size={"sm"}
                            text={LOAD_TEXT}
                            onClick={() => preview.load()}
                        />
                    )}
                </Widget>
            );
        }
        return (
            <Widget
                variant={"base"}
                outline
                padding={"sm"}
                title={TITLE}
                icon={<Widget.Icon icon={<VisibilityIcon />} label={ICON_LABEL} />}
                description={PreviewRowCount.shown(vm) ? PreviewRowCount.text(vm) : undefined}
                headerActions={
                    <IconButton
                        icon={<RefreshIcon />}
                        variant={"ghost"}
                        size={"sm"}
                        aria-label={REFRESH_LABEL}
                        onClick={() => preview.load()}
                    />
                }
            >
                <PreviewBody preview={preview} vm={vm} />
                <ListPreviewDialog preview={preview} vm={vm} />
            </Widget>
        );
    }
);
