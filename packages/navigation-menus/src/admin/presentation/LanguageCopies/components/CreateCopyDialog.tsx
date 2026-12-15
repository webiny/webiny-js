import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { RadioGroup } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { useToast } from "@webiny/admin-ui";
import { LanguageOptionText } from "~/admin/domain/LanguageOptionText.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import type { LanguageCopiesPresenter } from "../abstractions.js";

const NO_LANGUAGES = "There are no other languages to copy into.";

export interface CreateCopyDialogProps {
    presenter: LanguageCopiesPresenter.Interface;
}

export const CreateCopyDialog = createReactiveComponent(({ presenter }: CreateCopyDialogProps) => {
    const toast = useToast();
    const create = presenter.vm.create;
    if (!create) {
        return null;
    }

    const submit = async () => {
        const language = create.languageOptions.find(option => option.code === create.language);
        const menuId = await presenter.createCopy();
        if (menuId) {
            toast.showSuccessToast({
                title: `${language?.label ?? create.language} copy created.`
            });
        }
    };

    const alert = create.error ?? create.languageError;

    return (
        <Dialog
            open={true}
            onOpenChange={open => {
                if (!open) {
                    presenter.closeCreate();
                }
            }}
            size={"md"}
            title={"Create language copy"}
            loading={create.creating}
            actions={
                <>
                    <Dialog.CancelAction disabled={create.creating} />
                    <Button
                        variant={"primary"}
                        text={"Create copy"}
                        disabled={!create.canSubmit}
                        onClick={() => void submit()}
                    />
                </>
            }
        >
            {create.languagesError ? (
                <Alert type={"danger"} variant={"subtle"}>
                    {create.languagesError}
                </Alert>
            ) : null}
            {create.noLanguages ? (
                <Alert type={"info"} variant={"subtle"}>
                    {NO_LANGUAGES}
                </Alert>
            ) : (
                <Select
                    label={"Language"}
                    value={create.language ?? undefined}
                    placeholder={"Select a language"}
                    disabled={create.languagesLoading}
                    options={create.languageOptions.map(option => ({
                        label: LanguageOptionText.from(option.code, option.label).toString(),
                        value: option.code
                    }))}
                    onChange={value => presenter.setCreateLanguage(value)}
                />
            )}
            {create.preflight ? <Text as={"div"}>{create.preflight}</Text> : null}
            <RadioGroup
                label={"Sync mode"}
                value={create.syncMode}
                items={create.syncModeOptions.map(option => ({
                    label: option.label,
                    value: option.value,
                    description: option.description,
                    disabled: option.disabled
                }))}
                onChange={value => presenter.setCreateSyncMode(value as SyncMode)}
                note={create.syncModeNote ?? undefined}
            />
            {alert ? (
                <Alert type={"danger"} variant={"subtle"}>
                    {alert}
                </Alert>
            ) : null}
        </Dialog>
    );
});
