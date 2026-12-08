import React from "react";
import { observer } from "mobx-react-lite";
import { ReactComponent as PublishIcon } from "@webiny/icons/visibility.svg";
import { useFeature } from "@webiny/app";
import { BulkActionButton } from "@webiny/app-admin/components/BulkActions/index.js";
import { useBulkActionDialog } from "@webiny/app-admin/components/BulkActions/index.js";
import { usePageListPresenter } from "../../PageListPresenterProvider.js";
import { BulkPublishFeature } from "~/presentation/pages/bulkActions/feature.js";

export const BulkActionPublish = observer(() => {
    const presenter = usePageListPresenter();
    const { showConfirmationDialog, showResultsDialog } = useBulkActionDialog();
    const { presenter: bulkPublish } = useFeature(BulkPublishFeature);

    const selection = presenter.list.vm.selection;
    const selectedItems = presenter.list.vm.rows.filter(row => {
        return selection.selectedIds.has(row.entryId);
    });

    const openPublishDialog = () =>
        showConfirmationDialog({
            title: "Publish pages",
            message: `You are about to publish ${selection.label}. Are you sure you want to continue?`,
            loadingLabel: `Processing ${selection.label}`,
            execute: async () => {
                await bulkPublish.execute(selectedItems);
                presenter.list.actions.selection.deselectAll();

                showResultsDialog({
                    results: bulkPublish.vm.results,
                    title: "Publish pages",
                    message: "Finished publishing pages! See full report below:"
                });
            }
        });

    return (
        <BulkActionButton
            text="Publish"
            tooltipContent={`Publish ${selection.label}`}
            icon={<PublishIcon />}
            onClick={openPublishDialog}
        />
    );
});
