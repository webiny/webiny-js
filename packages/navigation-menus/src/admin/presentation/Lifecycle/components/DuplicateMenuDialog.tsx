import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import { IdentifierField } from "~/admin/presentation/IdentifierCheck/components/IdentifierField.js";
import type { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/abstractions.js";

const INFO =
    "Copies the original and all its language copies with their sync modes. Everything starts as a draft.";

export interface DuplicateMenuDialogProps {
    presenter: DuplicateMenuPresenter.Interface;
    /** Called with the new group and its title after the dialog closed. */
    onDuplicated: (group: MenuGroupData, title: string) => void;
}

export const DuplicateMenuDialog = createReactiveComponent(
    ({ presenter, onDuplicated }: DuplicateMenuDialogProps) => {
        const { vm } = presenter;

        const submit = async () => {
            const title = vm.newMenuTitle;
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
                    feedback={vm.identifierFeedback}
                    disabled={vm.duplicating}
                    onChange={value => presenter.setIdentifier(value)}
                    onEnter={() => void submit()}
                />
                <Alert type={"info"} variant={"subtle"}>
                    {INFO}
                </Alert>
                {vm.alert ? (
                    <Alert type={"danger"} variant={"subtle"}>
                        {vm.alert}
                    </Alert>
                ) : null}
            </Dialog>
        );
    }
);
