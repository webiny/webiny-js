import React from "react";
import { observer } from "mobx-react-lite";
import { Alert, Button, Dialog, Input, Select } from "@webiny/admin-ui";
import type { IdentifierState } from "../../IdentifierCheck/IdentifierState.js";
import type { INewMenuPresenter } from "../abstractions.js";

const ANY_LANGUAGE = "Any language";
/** Radix Select has no empty item value, so "Any language" travels as this marker. */
const ANY_LANGUAGE_VALUE = "__any__";
const INVALID_IDENTIFIER = "Use lowercase letters, numbers and hyphens.";

export interface NewMenuDialogProps {
    presenter: INewMenuPresenter;
    /** Called with the new menu's id after the dialog closed. */
    onCreated: (menuId: string) => void;
}

interface IdentifierFeedback {
    note?: string;
    message?: string;
}

const identifierFeedback = (state: IdentifierState): IdentifierFeedback => {
    switch (state.kind) {
        case "checking":
            return { note: "Checking…" };
        case "available":
            return { note: "Available" };
        case "taken":
            return { message: `${state.takenByTitle} already uses this identifier.` };
        case "invalid":
            return { message: INVALID_IDENTIFIER };
        default:
            return {};
    }
};

/** Create a menu: title, identifier with a live availability check, optional language (designer answer 3). */
export const NewMenuDialog = observer(({ presenter, onCreated }: NewMenuDialogProps) => {
    const { vm } = presenter;
    const feedback = identifierFeedback(vm.identifierState);
    const alert =
        vm.error ?? (vm.identifierState.kind === "error" ? vm.identifierState.message : null);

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
            <Input
                label={"Title"}
                required={true}
                value={vm.title}
                onChange={value => presenter.setTitle(value)}
                onEnter={() => void submit()}
            />
            <Input
                label={"Identifier"}
                required={true}
                value={vm.identifier}
                onChange={value => presenter.setIdentifier(value)}
                onEnter={() => void submit()}
                note={feedback.note}
                validation={
                    feedback.message ? { isValid: false, message: feedback.message } : undefined
                }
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
                        label: option.label,
                        value: option.code
                    }))
                ]}
                note={"Pick a language if you'll make language copies later."}
            />
            {alert ? (
                <Alert type={"danger"} variant={"subtle"}>
                    {alert}
                </Alert>
            ) : null}
        </Dialog>
    );
});
