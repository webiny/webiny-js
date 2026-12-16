import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { IdentifierField } from "~/admin/presentation/IdentifierCheck/components/IdentifierField.js";
import type { NewMenuPresenter } from "~/admin/presentation/NewMenu/abstractions.js";

export interface NewMenuDialogProps {
    presenter: NewMenuPresenter.Interface;
    /** Called with the new menu's id after the dialog closed. */
    onCreated: (menuId: string) => void;
}

export const NewMenuDialog = createReactiveComponent(
    ({ presenter, onCreated }: NewMenuDialogProps) => {
        const { vm } = presenter;
        const submit = async () => {
            const menuId = await presenter.submit();
            if (menuId) {
                onCreated(menuId);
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
                title={"New menu"}
                description={"The website loads a menu by its identifier."}
                loading={vm.creating}
                actions={
                    <>
                        <Dialog.CancelAction disabled={vm.creating} />
                        <Button
                            variant={"primary"}
                            text={"Create menu"}
                            disabled={!vm.canSubmit}
                            onClick={() => void submit()}
                        />
                    </>
                }
            >
                {vm.error ? (
                    <Alert type={"danger"} variant={"subtle"}>
                        {`Couldn't create the menu: ${vm.error}`}
                    </Alert>
                ) : null}
                <Input
                    label={"Title"}
                    required={true}
                    value={vm.title}
                    onChange={value => presenter.setTitle(value)}
                    onEnter={() => void submit()}
                />
                <IdentifierField
                    label={"Identifier"}
                    value={vm.identifier}
                    feedback={vm.identifierFeedback}
                    disabled={false}
                    onChange={value => presenter.setIdentifier(value)}
                    onEnter={() => void submit()}
                />
                <Select
                    label={"Language"}
                    value={vm.languageSelectValue}
                    onChange={value => presenter.selectLanguage(value)}
                    options={vm.languageSelectOptions}
                    note={"Pick a language if you'll make language copies later."}
                />
            </Dialog>
        );
    }
);
