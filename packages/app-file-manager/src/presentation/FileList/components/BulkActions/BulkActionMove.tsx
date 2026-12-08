import React, { useCallback } from "react";
import { useMemo } from "react";
import { ReactComponent as MoveIcon } from "@webiny/icons/exit_to_app.svg";
import { type NodeDto } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";
import { useMoveToFolderDialog } from "@webiny/app-aco";
import { observer } from "mobx-react-lite";
import { useFeature } from "@webiny/app";
import { BulkAction } from "./useBulkActionWorker.js";
import { getFilesLabel } from "./useBulkActionWorker.js";
import { useFileManagerPresenter } from "../../FileManagerPresenterProvider.js";
import { BulkMoveFilesFeature } from "~/presentation/FileList/bulkActions/feature.js";
import { ROOT_FOLDER } from "~/domain/constants.js";

export const BulkActionMove = observer(function BulkActionMove() {
    const { useWorker, useButtons, useDialog } = BulkAction;
    const { ButtonDefault } = useButtons();
    const worker = useWorker();
    const { showConfirmationDialog, showResultsDialog } = useDialog();
    const { showDialog: showMoveDialog } = useMoveToFolderDialog();

    const { vm } = useFileManagerPresenter();
    const { presenter: bulkMove } = useFeature(BulkMoveFilesFeature);

    const currentFolderId = vm.folders.currentFolderId;

    const filesLabel = useMemo(() => {
        return getFilesLabel(worker.items.length);
    }, [worker.items.length]);

    const openWorkerDialog = useCallback(
        (folder: NodeDto) => {
            showConfirmationDialog({
                title: "Move files",
                message: `You are about to move ${filesLabel} to ${folder.label}. Are you sure you want to continue?`,
                loadingLabel: `Processing ${filesLabel}`,
                execute: async () => {
                    await bulkMove.execute(worker.items, folder.id);
                    worker.resetItems();

                    showResultsDialog({
                        results: bulkMove.vm.results,
                        title: "Move files",
                        message: "Finished moving files! See full report below:"
                    });
                }
            });
        },
        [filesLabel, worker.items]
    );

    const openMoveDialog = () =>
        showMoveDialog({
            title: "Select folder",
            message: "Select a new location for selected files:",
            loadingLabel: `Processing ${filesLabel}`,
            acceptLabel: `Move`,
            focusedFolderId: currentFolderId || ROOT_FOLDER,
            async onAccept({ folder }) {
                openWorkerDialog(folder);
            }
        });

    return (
        <Tooltip
            side={"bottom"}
            content={`Move ${filesLabel}`}
            trigger={
                <ButtonDefault icon={<MoveIcon />} onAction={openMoveDialog} size={"sm"}>
                    {`Move`}
                </ButtonDefault>
            }
        />
    );
});
