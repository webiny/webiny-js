import React, { useMemo } from "react";
import { Tooltip } from "@webiny/admin-ui";
import { ReactComponent as DeleteIcon } from "@webiny/icons/delete.svg";
import { observer } from "mobx-react-lite";
import { useFeature } from "@webiny/app";
import { getRedirectsLabel } from "./getRedirectsLabel.js";
import { BulkDeleteRedirectsFeature } from "~/presentation/redirects/bulkActions/feature.js";
import { RedirectListConfig } from "../configs/RedirectListConfig.js";
import { useRedirectListPresenter } from "./RedirectListPresenterProvider.js";

const { useButtons, useDialog } = RedirectListConfig.Browser.BulkAction;

export const BulkActionDelete = observer(() => {
    const { ButtonDefault } = useButtons();
    const { vm, actions } = useRedirectListPresenter();
    const { presenter: bulkDelete } = useFeature(BulkDeleteRedirectsFeature);
    const { showConfirmationDialog, showResultsDialog } = useDialog();

    const { rows } = vm.list;
    const { selectedIds, selectedCount } = vm.list.selection;

    const redirectsLabel = useMemo(() => {
        return getRedirectsLabel(selectedCount);
    }, [selectedCount]);

    const openDeleteDialog = () =>
        showConfirmationDialog({
            title: "Delete redirects",
            message: `You are about to delete ${redirectsLabel}. Are you sure you want to continue?`,
            loadingLabel: `Processing ${redirectsLabel}...`,
            execute: async () => {
                const selectedItems = rows.filter(row => selectedIds.has(row.id));
                await bulkDelete.execute(selectedItems);
                actions.selection.deselectAll();

                showResultsDialog({
                    results: bulkDelete.vm.results,
                    title: "Delete redirects",
                    message: "Finished deleting redirects! See full report below:"
                });
            }
        });

    return (
        <Tooltip
            side={"bottom"}
            content={`Delete ${redirectsLabel}`}
            trigger={
                <ButtonDefault icon={<DeleteIcon />} onAction={openDeleteDialog} size={"sm"}>
                    {`Delete`}
                </ButtonDefault>
            }
        />
    );
});
