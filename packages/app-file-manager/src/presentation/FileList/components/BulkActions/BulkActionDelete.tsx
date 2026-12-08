import React, { useMemo } from "react";
import { Tooltip } from "@webiny/admin-ui";
import { ReactComponent as DeleteIcon } from "@webiny/icons/delete.svg";
import { observer } from "mobx-react-lite";
import { useFeature } from "@webiny/app";
import { BulkAction } from "./useBulkActionWorker.js";
import { getFilesLabel } from "./useBulkActionWorker.js";
import { useFileManagerPresenter } from "../../FileManagerPresenterProvider.js";
import { BulkDeleteFilesFeature } from "~/presentation/FileList/bulkActions/feature.js";

export const BulkActionDelete = observer(function BulkActionDelete() {
    const { useWorker, useButtons, useDialog } = BulkAction;
    const { ButtonDefault } = useButtons();
    const worker = useWorker();
    const { showConfirmationDialog, showResultsDialog } = useDialog();

    const { vm } = useFileManagerPresenter();
    const { presenter: bulkDelete } = useFeature(BulkDeleteFilesFeature);

    const filesLabel = useMemo(() => {
        return getFilesLabel(worker.items.length);
    }, [worker.items.length]);

    const openDeleteDialog = () =>
        showConfirmationDialog({
            title: "Delete files",
            message: `You are about to delete ${filesLabel}. Are you sure you want to continue?`,
            loadingLabel: `Processing ${filesLabel}`,
            execute: async () => {
                await bulkDelete.execute(worker.items);
                worker.resetItems();

                showResultsDialog({
                    results: bulkDelete.vm.results,
                    title: "Delete files",
                    message: "Finished deleting files! See full report below:"
                });
            }
        });

    if (!vm.permissions.canDelete) {
        return null;
    }

    return (
        <Tooltip
            side={"bottom"}
            content={`Delete ${filesLabel}`}
            trigger={
                <ButtonDefault icon={<DeleteIcon />} onAction={openDeleteDialog} size={"sm"}>
                    {`Delete`}
                </ButtonDefault>
            }
        />
    );
});
