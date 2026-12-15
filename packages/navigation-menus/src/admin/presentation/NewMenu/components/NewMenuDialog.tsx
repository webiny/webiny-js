import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { LanguageOptionText } from "~/admin/domain/LanguageOptionText.js";
import { IdentifierField } from "../../IdentifierCheck/components/IdentifierField.js";
import type { NewMenuPresenter } from "../abstractions.js";

const ANY_LANGUAGE = "Any language";
const CHECK_FAILED_NOTE =
    "Couldn't check this identifier. You can still create the menu; it's checked again when you do.";
/** Radix Select has no empty item value, so "Any language" travels as this marker. */
const ANY_LANGUAGE_VALUE = "__any__";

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
                    state={vm.identifierState}
                    disabled={false}
                    onChange={value => presenter.setIdentifier(value)}
                    onEnter={() => void submit()}
                    checkFailedNote={CHECK_FAILED_NOTE}
                />
                <Select
                    label={"Language"}
                    value={vm.language ?? ANY_LANGUAGE_VALUE}
                    onChange={value =>
                        presenter.setLanguage(value === ANY_LANGUAGE_VALUE ? null : value)
                    }
                    options={[
                        { label: ANY_LANGUAGE, value: ANY_LANGUAGE_VALUE },
                        ...vm.languageOptions.map(option => ({
                            label: LanguageOptionText.from(option.code, option.label).toString(),
                            value: option.code
                        }))
                    ]}
                    note={"Pick a language if you'll make language copies later."}
                />
            </Dialog>
        );
    }
);
