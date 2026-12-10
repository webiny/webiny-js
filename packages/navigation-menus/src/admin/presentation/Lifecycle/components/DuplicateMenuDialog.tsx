import React from "react";
import { observer } from "mobx-react-lite";
import { Alert, Button, Dialog, Input } from "@webiny/admin-ui";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import { IdentifierField } from "../../IdentifierCheck/components/IdentifierField.js";
import type { IDuplicateMenuPresenter } from "../DuplicateMenu/abstractions.js";

const INFO =
    "Copies the original and all its language copies with their sync modes. Everything starts as a draft.";

export interface DuplicateMenuDialogProps {
    presenter: IDuplicateMenuPresenter;
    /** Called with the new group and its title after the dialog closed. */
    onDuplicated: (group: MenuGroupData, title: string) => void;
}

/** Duplicate a menu with its language copies as a new menu (Decision 11). */
export const DuplicateMenuDialog = observer(
    ({ presenter, onDuplicated }: DuplicateMenuDialogProps) => {
        const { vm } = presenter;
        const alert =
            vm.error ?? (vm.identifierState.kind === "error" ? vm.identifierState.message : null);

        const submit = async () => {
            const title = vm.title.trim();
            const group = await presenter.submit();
            if (group) {
                onDuplicated(group, title);
            }
        };

        return (
            <Dialog
                open={vm.open}
                onOpenChange={open => {
                    if (!open) {
                        presenter.close();
                    }
                }}
                size={"md"}
                title={"Duplicate as new menu"}
                loading={vm.duplicating}
                actions={
                    <>
                        <Dialog.CancelAction disabled={vm.duplicating} />
                        <Button
                            variant={"primary"}
                            text={"Duplicate"}
                            disabled={!vm.canSubmit}
                            onClick={() => void submit()}
                        />
                    </>
                }
            >
                <Input
                    label={"Title"}
                    required={true}
                    value={vm.title}
                    disabled={vm.duplicating}
                    onChange={value => presenter.setTitle(value)}
                    onEnter={() => void submit()}
                />
                <IdentifierField
                    label={"New identifier"}
                    value={vm.identifier}
                    state={vm.identifierState}
                    disabled={vm.duplicating}
                    onChange={value => presenter.setIdentifier(value)}
                    onEnter={() => void submit()}
                />
                <Alert type={"info"} variant={"subtle"}>
                    {INFO}
                </Alert>
                {alert ? (
                    <Alert type={"danger"} variant={"subtle"}>
                        {alert}
                    </Alert>
                ) : null}
            </Dialog>
        );
    }
);
