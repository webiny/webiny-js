import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Link } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Loader } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ListPreviewRowItem } from "./ListPreviewRowItem.js";
import type { ListPreviewNotReady } from "~/admin/presentation/MenuEditor/ListPreview/abstractions.js";
import type { ListPreviewPresenter } from "~/admin/presentation/MenuEditor/ListPreview/abstractions.js";
import type { ListPreviewVm } from "~/admin/presentation/MenuEditor/ListPreview/abstractions.js";

const MUTED = "text-neutral-strong";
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

interface PreviewBodyProps {
    preview: ListPreviewPresenter.Interface;
    vm: ListPreviewVm;
}

export const PreviewBody = createReactiveComponent(({ preview, vm }: PreviewBodyProps) => {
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
