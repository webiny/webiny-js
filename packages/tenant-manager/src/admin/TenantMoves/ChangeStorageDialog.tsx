import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { ChangeStoragePresenter } from "./abstractions.js";
import { LastMoveFailure } from "./LastMoveFailure.js";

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
            loading={vm.submitting ? { text: "Starting the move..." } : false}
            actions={
                <>
                    <Dialog.CancelAction text={"Cancel"} onClick={() => presenter.close()} />
                    <Dialog.ConfirmAction
                        text={"Start move"}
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
                <LastMoveFailure presenter={presenter} />
                <Text as={"div"}>
                    The tenant&apos;s data is copied in the background. Then the tenant switches to
                    the new storage by itself. The old data stays where it is.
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
                <Alert type={"info"} variant={"subtle"}>
                    The tenant can be used during the move. Changes made while its data is copied
                    show up on the new storage a little after the switch.
                </Alert>
            </div>
        </Dialog>
    );
});
