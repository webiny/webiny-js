import React, { useCallback } from "react";
import { useMemo } from "react";
import { ReactComponent as MoveIcon } from "@webiny/icons/exit_to_app.svg";
import { type NodeDto } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";
import { useMoveToFolderDialog } from "@webiny/app-aco";
import { observer } from "mobx-react-lite";
import { useFeature } from "@webiny/app";
import { ROOT_FOLDER } from "~/constants.js";
import { BulkMoveRedirectsFeature } from "~/presentation/redirects/bulkActions/feature.js";
import { RedirectListConfig } from "../configs/RedirectListConfig.js";
import { useRedirectListPresenter } from "./RedirectListPresenterProvider.js";
import { getRedirectsLabel } from "./getRedirectsLabel.js";

const { useButtons, useDialog } = RedirectListConfig.Browser.BulkAction;

export const BulkActionMove = observer(() => {
    const { ButtonDefault } = useButtons();
    const { vm, actions } = useRedirectListPresenter();
    const { presenter: bulkMove } = useFeature(BulkMoveRedirectsFeature);

    const { showConfirmationDialog, showResultsDialog } = useDialog();
    const { showDialog: showMoveDialog } = useMoveToFolderDialog();

    const currentFolderId = vm.folders.currentFolderId;
    const { rows } = vm.list;
    const { selectedIds, selectedCount } = vm.list.selection;

    const redirectsLabel = useMemo(() => {
        return getRedirectsLabel(selectedCount);
    }, [selectedCount]);

    const openWorkerDialog = useCallback(
        (folder: NodeDto) => {
            showConfirmationDialog({
                title: "Move redirects",
                message: `You are about to move ${redirectsLabel} to ${folder.label}. Are you sure you want to continue?`,
                loadingLabel: `Processing ${redirectsLabel}...`,
                execute: async () => {
                    const selectedItems = rows.filter(row => selectedIds.has(row.id));
                    await bulkMove.execute(selectedItems, folder.id);
                    actions.selection.deselectAll();

                    showResultsDialog({
                        results: bulkMove.vm.results,
                        title: "Move redirects",
                        message: "Finished moving redirects! See full report below:"
                    });
                }
            });
        },
        [redirectsLabel, rows, selectedIds]
    );

    const openMoveDialog = () =>
        showMoveDialog({
            title: "Select folder",
            message: "Select a new location for selected redirects:",
            loadingLabel: `Processing ${redirectsLabel}...`,
            acceptLabel: `Move`,
            focusedFolderId: currentFolderId || ROOT_FOLDER,
            async onAccept({ folder }) {
                openWorkerDialog(folder);
            }
        });

    return (
        <Tooltip
            side={"bottom"}
            content={`Move ${redirectsLabel}`}
            trigger={
                <ButtonDefault icon={<MoveIcon />} onAction={openMoveDialog} size={"sm"}>
                    {`Move`}
                </ButtonDefault>
            }
        />
    );
});
