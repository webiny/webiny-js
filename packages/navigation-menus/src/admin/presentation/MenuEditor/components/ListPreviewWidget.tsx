import React from "react";
import { observer } from "mobx-react-lite";
import { Alert, IconButton, Link, List, Loader, Tag, Text, Widget } from "@webiny/admin-ui";
import { ReactComponent as VisibilityIcon } from "@webiny/icons/visibility.svg";
import { ReactComponent as RefreshIcon } from "@webiny/icons/refresh.svg";
import type {
    ListPreviewNotReady,
    ListPreviewPresenter,
    ListPreviewRow,
    ListPreviewRowReason,
    ListPreviewVm
} from "../ListPreview/abstractions.js";

const MUTED = "text-neutral-strong";
// Placeholders (Decision 9; designer question: no artboard for the states).
const TITLE = "Preview";
const ICON_LABEL = "Preview icon";
const REFRESH_LABEL = "Refresh preview";
const LOADING_LABEL = "Loading the preview";
const NOTHING_TEXT = "Nothing matches yet.";
const FAILED_TEXT = "The preview could not load.";
const FIX_FIELDS_TEXT = "Fix the marked fields to see a preview.";
const NO_URL_TAG = "URL could not be built";
const NOT_READY_TEXT: Record<ListPreviewNotReady, string> = {
    title: "Add a title to see a preview.",
    data: "Complete the form to see a preview.",
    both: "Add a title and complete the form to see a preview."
};
const REASON_TEXT: Record<ListPreviewRowReason, string> = {
    noUrl: "No URL",
    unsafeUrl: "Unsafe URL"
};

export interface ListPreviewWidgetProps {
    preview: ListPreviewPresenter.Interface;
}

interface PreviewRowProps {
    row: ListPreviewRow;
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

const matchingText = (vm: ListPreviewVm): string =>
    vm.total === null
        ? `${vm.shown} matching · read only`
        : `${vm.shown} of ${vm.total} matching · read only`;

const PreviewRow = ({ row }: PreviewRowProps) => {
    if (row.url !== null) {
        return <List.Item title={row.title} description={row.url} />;
    }
    return (
        <List.Item
            title={
                <span className={"flex items-center gap-sm"}>
                    {row.title}
                    <Tag content={NO_URL_TAG} variant={"destructive-light"} />
                </span>
            }
            description={REASON_TEXT[row.reason ?? "noUrl"]}
        />
    );
};

/** One state at a time: loading, failed, not ready, issues, query error, rows (Decision 9). */
const PreviewBody = observer(({ preview, vm }: PreviewBodyProps) => {
    if (vm.loading) {
        return <Loader size={"sm"} aria-label={LOADING_LABEL} />;
    }
    if (vm.failed) {
        return <Text className={MUTED}>{FAILED_TEXT}</Text>;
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
                    <PreviewRow key={row.key} row={row} />
                ))}
            </List>
            {!vm.showAll && vm.shown > vm.rows.length ? (
                <Link
                    to={""}
                    onClick={event => {
                        event.preventDefault();
                        preview.toggleShowAll();
                    }}
                >
                    {`Show all (${vm.shown})`}
                </Link>
            ) : null}
        </>
    );
});

/** The selected list node's preview beside its form (Decision 9, `NodeList` artboard). */
export const ListPreviewWidget = observer(({ preview }: ListPreviewWidgetProps) => {
    const { vm } = preview;
    if (!vm.visible) {
        return null;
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
                    onClick={() => preview.refresh()}
                />
            }
        >
            <PreviewBody preview={preview} vm={vm} />
        </Widget>
    );
});
