import React, { useCallback } from "react";
import { Text } from "@webiny/admin-ui";
import { useConfirmationDialog } from "@webiny/app-admin";
import { useSnackbar } from "@webiny/app-admin";
import { useContainer } from "@webiny/app";
import { DeleteRedirectUseCase } from "~/features/redirects/deleteRedirect/abstractions.js";
import type { RedirectDto } from "~/domain/Redirect/RedirectDto.js";

interface UseDeleteRedirectParams {
    redirect: Pick<RedirectDto, "id" | "title">;
    onDelete?: () => void;
}

export const useDeleteRedirect = ({ redirect, onDelete }: UseDeleteRedirectParams) => {
    const container = useContainer();
    const deleteRedirectUseCase = container.resolve(DeleteRedirectUseCase);
    const { showSnackbar } = useSnackbar();

    const { showConfirmation } = useConfirmationDialog({
        title: "Delete redirect",
        loading: "Deleting redirect...",
        message: (
            <Text>
                You are about to permanently delete redirect <strong>{redirect.title}</strong>. Are
                you sure you want to continue?
            </Text>
        )
    });

    const openDeleteDialog = useCallback(
        () =>
            showConfirmation(async () => {
                const result = await deleteRedirectUseCase.execute({ id: redirect.id });
                if (result.isFail()) {
                    showSnackbar(result.error.message || `Error while deleting ${redirect.title}`);
                    return;
                }
                showSnackbar(`${redirect.title} was deleted successfully!`);
                if (onDelete) {
                    onDelete();
                }
            }),
        [redirect.id]
    );

    return { openDeleteDialog };
};
