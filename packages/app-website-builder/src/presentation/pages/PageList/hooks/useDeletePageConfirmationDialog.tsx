import React, { useCallback } from "react";
import { useDeletePage } from "~/features/pages/index.js";
import { useConfirmationDialog } from "@webiny/app-admin";
import { useSnackbar } from "@webiny/app-admin";
import type { PageDto } from "~/domain/Page/index.js";

interface UseDeletePageConfirmationDialogProps {
    page: PageDto;
}

export const useDeletePageConfirmationDialog = ({ page }: UseDeletePageConfirmationDialogProps) => {
    const { deletePage } = useDeletePage();
    const { showSnackbar } = useSnackbar();

    const { showConfirmation } = useConfirmationDialog({
        title: "Delete page",
        message: (
            <p>
                You are about to move <strong>{page.properties.title}</strong> to trash. Are you
                sure you want to continue?
            </p>
        )
    });

    const openDeletePageConfirmationDialog = useCallback(
        () =>
            showConfirmation(async () => {
                const result = await deletePage({
                    id: page.id,
                    permanently: false
                });
                if (result.isFail()) {
                    // A decorator's own dialog was dismissed (e.g. a review in progress): not trashed.
                    if (result.error.is("WebsiteBuilder/Page/ActionCancelled")) {
                        return;
                    }
                    showSnackbar(
                        result.error.message || `Error while deleting ${page.properties.title}`
                    );
                    return;
                }

                showSnackbar(`${page.properties.title} was moved to trash!`);
            }),
        [page]
    );

    return { openDeletePageConfirmationDialog };
};
