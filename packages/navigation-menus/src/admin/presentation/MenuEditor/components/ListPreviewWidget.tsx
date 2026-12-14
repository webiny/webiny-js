import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Link } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Loader } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { Widget } from "@webiny/admin-ui";
import { ReactComponent as VisibilityIcon } from "@webiny/icons/visibility.svg";
import { ReactComponent as RefreshIcon } from "@webiny/icons/refresh.svg";
import { ListPreviewRowItem } from "./ListPreviewRowItem.js";
import { ListPreviewDialog } from "./ListPreviewDialog.js";
import type { ListPreviewNotReady } from "../ListPreview/abstractions.js";
import type { ListPreviewPresenter } from "../ListPreview/abstractions.js";
import type { ListPreviewVm } from "../ListPreview/abstractions.js";

const MUTED = "text-neutral-strong";
const TITLE = "Preview";
const ICON_LABEL = "Preview icon";
const REFRESH_LABEL = "Refresh preview";
const LOAD_TEXT = "Load preview";
const IDLE_TEXT = "Load the preview to see what this list returns now.";
const LOADING_LABEL = "Loading the preview";
const NOTHING_TEXT = "Nothing matches yet.";
const FAILED_TEXT = "Couldn't load the preview.";
const RETRY_TEXT = "Try again";
const FIX_FIELDS_TEXT = "Fix the marked fields to see a preview.";
const NOT_READY_TEXT: Record<ListPreviewNotReady, string> = {
    title: "Add a title to see a preview.",
    data: "Complete the form to see a preview.",
    both: "Add a title and complete the form to see a preview."
};
export interface ListPreviewWidgetProps {
    preview: ListPreviewPresenter.Interface;
    /** An unconfirmed rule-invalid state: its Alert action loads the preview instead. */
    hideLoad: boolean;
}

interface PreviewBodyProps {
    preview: ListPreviewPresenter.Interface;
    vm: ListPreviewVm;
}

/** The answer has rows to count: none of the other states applies. */
const showsRows = (vm: ListPreviewVm): boolean =>
    !vm.loading &&
    !vm.failed &&
    vm.notReady === null &&
    vm.issues.length === 0 &&
    vm.queryError === null;

const matchingText = (vm: ListPreviewVm): string => {
    if (vm.total === null) {
        return `${vm.shown} matching · read only`;
    }
    return `${vm.shown} of ${vm.total} matching · read only`;
};

const PreviewBody = createReactiveComponent(({ preview, vm }: PreviewBodyProps) => {
    if (vm.loading) {
        return <Loader size={"sm"} aria-label={LOADING_LABEL} />;
    }
    if (vm.failed) {
        return (
            <>
                <Text className={MUTED}>{FAILED_TEXT}</Text>
                <Button
                    variant={"secondary"}
                    size={"sm"}
                    text={RETRY_TEXT}
                    onClick={() => preview.load()}
                />
            </>
        );
    }
    if (vm.notReady) {
        return <Text className={MUTED}>{NOT_READY_TEXT[vm.notReady]}</Text>;
    }
    if (vm.issues.length > 0) {
        return (
            <Alert type={"warning"}>
                <div>{FIX_FIELDS_TEXT}</div>
                {vm.generalIssues.map((message, index) => (
                    <div key={`${index}-${message}`}>{message}</div>
                ))}
            </Alert>
        );
    }
    if (vm.queryError !== null) {
        return <Alert type={"warning"}>{vm.queryError}</Alert>;
    }
    if (vm.rows.length === 0) {
        return <Text className={MUTED}>{NOTHING_TEXT}</Text>;
    }
    return (
        <>
            <List>
                {vm.rows.map(row => (
                    <ListPreviewRowItem key={row.key} row={row} />
                ))}
            </List>
            {vm.shown > vm.rows.length ? (
                <Link
                    to={""}
                    onClick={event => {
                        event.preventDefault();
                        preview.openDialog();
                    }}
                >
                    {`Show all (${vm.shown})`}
                </Link>
            ) : null}
        </>
    );
});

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
                description={showsRows(vm) ? matchingText(vm) : undefined}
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
