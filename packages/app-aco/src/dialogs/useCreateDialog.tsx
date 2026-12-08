import React, { useCallback } from "react";
import { useState } from "react";
import { useStringFormatter } from "@webiny/app-admin/features/stringFormatter/useStringFormatter.js";
import { Grid } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { useDialogs } from "@webiny/app-admin";
import { useSnackbar } from "@webiny/app-admin";
import type { GenericFormData } from "@webiny/form";
import { Bind } from "@webiny/form";
import { useForm } from "@webiny/form";
import { validation } from "@webiny/validation";
import { FolderTree } from "~/components/index.js";
import { ROOT_FOLDER } from "~/constants.js";
import type { FolderDto } from "~/domain/folder/FolderDto.js";
import { useCreateFolder } from "~/features/folders/createFolder/index.js";
import { ParentFolderField } from "./ParentFolderField.js";

interface ShowDialogParams {
    currentParentId?: string | null;
}

interface UseCreateDialogResponse {
    showDialog: (params?: ShowDialogParams) => void;
}

interface FormComponentProps {
    currentParentId?: string | null;
}

const FormComponent = ({ currentParentId = null }: FormComponentProps) => {
    const [parentId, setParentId] = useState<string | null>(currentParentId);
    const form = useForm();
    const stringFormatter = useStringFormatter();

    const generateSlug = () => {
        if (form.data.slug || !form.data.title) {
            return;
        }

        // We want to update slug only when the folder is first being created.
        form.setValue("slug", stringFormatter.slugify(form.data.title));
    };

    return (
        <>
            <Grid>
                <Grid.Column span={12}>
                    <Bind name={"title"} validators={validation.create("required")}>
                        {bind => (
                            <Input
                                {...bind}
                                label={"Title"}
                                onBlur={generateSlug}
                                size={"lg"}
                                required
                                autoFocus={true}
                            />
                        )}
                    </Bind>
                </Grid.Column>
                <Grid.Column span={12}>
                    <Bind name={"slug"} validators={validation.create("required,slug")}>
                        <Input label={"Slug"} size={"lg"} required />
                    </Bind>
                </Grid.Column>
                <Grid.Column span={12}>
                    <ParentFolderField>
                        <Bind name={"parentId"} defaultValue={parentId}>
                            {({ onChange }) => (
                                <FolderTree
                                    focusedFolderId={parentId || ROOT_FOLDER}
                                    onFolderClick={folder => {
                                        setParentId(folder.id);
                                        onChange(folder.id === ROOT_FOLDER ? null : folder.id);
                                    }}
                                />
                            )}
                        </Bind>
                    </ParentFolderField>
                </Grid.Column>
            </Grid>
        </>
    );
};

export const useCreateDialog = (): UseCreateDialogResponse => {
    const dialogs = useDialogs();
    const { createFolder } = useCreateFolder();
    const { showSnackbar } = useSnackbar();

    const onAccept = useCallback(async (data: FolderDto) => {
        const result = await createFolder({
            ...data,
            parentId: data.parentId === ROOT_FOLDER ? null : data.parentId
        });

        if (result.isFail()) {
            showSnackbar(result.error.message);
            return;
        }

        showSnackbar("Folder created successfully!");
    }, []);

    const showDialog = (params?: ShowDialogParams) => {
        const { currentParentId = null } = params ?? {};

        dialogs.showDialog({
            title: "Create a new folder",
            content: <FormComponent currentParentId={currentParentId} />,
            acceptLabel: "Create folder",
            cancelLabel: "Cancel",
            loadingLabel: "Creating folder...",
            /**
             * We need to cast as there are no generics to pass for the onAccept function.
             */
            onAccept: onAccept as (data: GenericFormData) => Promise<void>
        });
    };

    return {
        showDialog
    };
};
