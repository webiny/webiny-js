import React from "react";
import { Button } from "@webiny/admin-ui";
import { useToast } from "@webiny/admin-ui";
import { useDialogs } from "@webiny/app-admin";
import { useRouter } from "@webiny/app-admin";
import { ReactComponent as NewRevisionIcon } from "@webiny/icons/add.svg";
import { useCreatePageRevisionFrom } from "~/features/pages/index.js";
import { useSelectFromDocument } from "~/BaseEditor/hooks/useSelectFromDocument.js";
import { Routes } from "~/routes.js";

export const NewRevisionButton = () => {
    const { goToRoute } = useRouter();
    const { showSuccessToast, showWarningToast } = useToast();
    const { createPageRevisionFrom } = useCreatePageRevisionFrom();
    const { showDialog } = useDialogs();

    const id = useSelectFromDocument(document => document.id);

    const createNewRevision = () => {
        showDialog({
            title: "Create a new page revision",
            icon: <NewRevisionIcon />,
            content:
                "You're about to create a new revision of this page. Are you sure you want to continue?",
            acceptLabel: "Yes, create new revision!",
            cancelLabel: "Cancel",
            onAccept: async () => {
                const result = await createPageRevisionFrom({ id });
                if (result.isFail()) {
                    showWarningToast({
                        title: "Could not create a new revision.",
                        description: result.error.message
                    });
                    return;
                }

                showSuccessToast({
                    title: "New revision was created successfully!"
                });

                goToRoute(Routes.Pages.Editor, {
                    id: result.value.id
                });
            }
        });
    };

    return (
        <Button
            variant="primary"
            text={"New Revision"}
            onClick={createNewRevision}
            icon={<NewRevisionIcon />}
        />
    );
};
