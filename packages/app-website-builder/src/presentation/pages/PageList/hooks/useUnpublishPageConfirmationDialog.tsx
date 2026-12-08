import React, { useCallback } from "react";
import { useUnpublishPage } from "~/features/pages/index.js";
import { useConfirmationDialog } from "@webiny/app-admin";
import { useSnackbar } from "@webiny/app-admin";
import type { PageDto } from "~/domain/Page/index.js";

interface UseUnpublishPageConfirmationDialogProps {
    page: PageDto;
}

export const useUnpublishPageConfirmationDialog = ({
    page
}: UseUnpublishPageConfirmationDialogProps) => {
    const { unpublishPage } = useUnpublishPage();
    const { showSnackbar } = useSnackbar();

    const { showConfirmation } = useConfirmationDialog({
        title: "Unpublish page",
        message: (
            <p>
                You are about to unpublish <strong>{page.properties.title}</strong>. Are you sure
                you want to continue?
            </p>
        )
    });

    const openUnpublishPageConfirmationDialog = useCallback(
        () =>
            showConfirmation(async () => {
                const result = await unpublishPage({ id: page.id });
                if (result.isFail()) {
                    showSnackbar(
                        result.error.message || `Error while unpublishing ${page.properties.title}`
                    );
                    return;
                }
                showSnackbar(`${page.properties.title} was unpublished successfully!`);
            }),
        [page]
    );

    return { openUnpublishPageConfirmationDialog };
};
