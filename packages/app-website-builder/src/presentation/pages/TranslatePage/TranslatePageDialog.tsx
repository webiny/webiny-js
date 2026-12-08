import React, { useState } from "react";
import { useDialog } from "@webiny/app-admin";
import { Dialog } from "@webiny/admin-ui";
import { Grid } from "@webiny/admin-ui";
import { useToast } from "@webiny/admin-ui";
import { useLanguages } from "@webiny/languages/exports/admin/languages.js";
import { Bind } from "@webiny/form";
import { Form } from "@webiny/form";
import { validation } from "@webiny/validation";
import { FolderPicker } from "@webiny/app-aco";
import { useTranslatePage } from "~/presentation/pages/hooks/useTranslatePage.js";
import { useEditPageUrl } from "~/presentation/pages/PageList/hooks/useEditPageUrl.js";
import { translatePageParams } from "./translatePageSchema.js";
import { LanguageSelector } from "~/presentation/components/LanguageSelector.js";

export const TRANSLATE_PAGE_DIALOG = "translatePage";

export const TranslatePageDialog = () => {
    const { params, closeDialog } = useDialog(translatePageParams);
    const { translatePage } = useTranslatePage();
    const { goToPageEditor } = useEditPageUrl();
    const { languages, loading } = useLanguages();
    const [translating, setTranslating] = useState(false);
    const { showWarningToast } = useToast();

    const handleSubmit = async (data: Record<string, unknown>) => {
        const { languageCode, folderId } = data as {
            languageCode: string;
            folderId: string;
        };

        setTranslating(true);

        const result = await translatePage({
            id: params.pageId,
            languageCode,
            folderId
        });

        setTranslating(false);

        if (result.isFail()) {
            showWarningToast({
                title: "Could not translate the page.",
                description: result.error.message
            });
            return;
        }

        closeDialog();
        goToPageEditor(result.value.id);
    };

    return (
        <Form onSubmit={handleSubmit} data={{ folderId: params.folderId }}>
            {({ submit }) => (
                <Dialog
                    open={true}
                    onClose={closeDialog}
                    dismissible={!translating}
                    loading={translating ? { text: "Translating page..." } : undefined}
                    title="Translate Page"
                    description="Select a target language and destination folder"
                    actions={
                        <>
                            <Dialog.CancelAction
                                onClick={closeDialog}
                                text="Cancel"
                                disabled={translating}
                            />
                            <Dialog.ConfirmAction
                                onClick={submit}
                                text={loading ? "Loading..." : "Confirm"}
                                disabled={translating}
                            />
                        </>
                    }
                >
                    <Grid>
                        <Grid.Column span={12}>
                            <Bind name="languageCode" validators={[validation.create("required")]}>
                                <LanguageSelector
                                    label="Target Language"
                                    placeholder="Select a language"
                                    currentLanguage={params.currentLanguage}
                                    languages={languages}
                                />
                            </Bind>
                        </Grid.Column>

                        <Grid.Column span={12}>
                            <Bind name={"folderId"} defaultValue={params.folderId}>
                                {({ value, onChange }) => (
                                    <FolderPicker
                                        label={"Destination Folder"}
                                        value={value}
                                        onChange={onChange}
                                        enableCreate={true}
                                    />
                                )}
                            </Bind>
                        </Grid.Column>
                    </Grid>
                </Dialog>
            )}
        </Form>
    );
};
