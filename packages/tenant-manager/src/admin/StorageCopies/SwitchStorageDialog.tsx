import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { SwitchStoragePresenter } from "./abstractions.js";
import { UnrecognisedRecords } from "./UnrecognisedRecords.js";

interface SwitchStorageDialogProps {
    presenter: SwitchStoragePresenter.Interface;
}

export const SwitchStorageDialog = createReactiveComponent(function SwitchStorageDialog({
    presenter
}: SwitchStorageDialogProps) {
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
            loading={vm.submitting ? { text: "Switching..." } : false}
            actions={
                <>
                    <Dialog.CancelAction text={"Cancel"} onClick={() => presenter.close()} />
                    <Dialog.ConfirmAction text={"Switch"} onClick={() => presenter.submit()} />
                </>
            }
        >
            <div className={"flex flex-col gap-md"}>
                {vm.error ? (
                    <Alert type={"danger"} variant={"subtle"}>
                        {vm.error}
                    </Alert>
                ) : null}
                <Alert type={"warning"} variant={"subtle"}>
                    The copy was made on {vm.copiedOn}. Changes made in the tenant after that will
                    be missing.
                </Alert>
                <Text as={"div"}>
                    From the next request, the tenant runs on {vm.target}. Background tasks that are
                    running in it stop and don&apos;t continue. The old data is kept on {vm.source}.
                </Text>
                {vm.unrecognised ? <UnrecognisedRecords records={vm.unrecognised} /> : null}
                {vm.missingModels ? (
                    <Text as={"div"} size={"sm"} className={"text-neutral-muted"}>
                        The copy includes entries of models that no longer exist: {vm.missingModels}
                    </Text>
                ) : null}
            </div>
        </Dialog>
    );
});
