import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { ChangeStoragePresenter } from "./abstractions.js";
import { LastCopyFailure } from "./LastCopyFailure.js";

interface ChangeStorageDialogProps {
    presenter: ChangeStoragePresenter.Interface;
}

export const ChangeStorageDialog = createReactiveComponent(function ChangeStorageDialog({
    presenter
}: ChangeStorageDialogProps) {
    const { vm } = presenter;

    return (
        <Dialog
            open={vm.open}
            onOpenChange={open => {
                if (!open && !vm.submitting) {
                    presenter.close();
                }
            }}
            title={vm.title}
            loading={vm.submitting ? { text: "Starting the copy..." } : false}
            actions={
                <>
                    <Dialog.CancelAction text={"Cancel"} onClick={() => presenter.close()} />
                    <Dialog.ConfirmAction
                        text={"Start copy"}
                        disabled={!vm.canSubmit}
                        onClick={() => presenter.submit()}
                    />
                </>
            }
        >
            <div className={"flex flex-col gap-md"}>
                {vm.error ? (
                    <Alert type={"danger"} variant={"subtle"}>
                        {vm.error}
                    </Alert>
                ) : null}
                <LastCopyFailure presenter={presenter} />
                <Text as={"div"}>
                    The tenant&apos;s data is copied in the background, and the tenant keeps running
                    on its current storage. Once the copy is checked, you switch the tenant to it
                    yourself.
                </Text>
                <Select
                    label={"New storage"}
                    placeholder={"Select a storage"}
                    options={vm.targets}
                    value={vm.selected ?? undefined}
                    onChange={value => presenter.select(value)}
                    displayResetAction={false}
                    required={true}
                />
                <Alert type={"warning"} variant={"subtle"}>
                    Don&apos;t create or change anything in this tenant during the copy, and until
                    you&apos;ve switched it. Changes made after the copy starts can be missing from
                    it.
                </Alert>
            </div>
        </Dialog>
    );
});
