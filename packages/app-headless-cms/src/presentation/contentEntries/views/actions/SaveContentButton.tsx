import React from "react";
import { observer } from "mobx-react-lite";
import { Button } from "@webiny/admin-ui";
import { useToast } from "@webiny/admin-ui";
import { isPublishingEnabled } from "@webiny/app-headless-cms-common";
import { usePermission } from "~/admin/hooks/usePermission.js";
import { useContentEntryFormPresenter } from "~/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { useContentEntriesPresenter } from "~/presentation/contentEntries/list/useContentEntriesPresenter.js";

export const SaveContentButton = observer(() => {
    const { canEdit } = usePermission();
    const presenter = useContentEntryFormPresenter();
    const listPresenter = useContentEntriesPresenter();
    const { showSuccessToast } = useToast();

    if (
        presenter.vm.canCreateNewRevision ||
        !presenter.vm.canSave ||
        (presenter.vm.entry && !canEdit(presenter.vm.entry, "cms.contentEntry"))
    ) {
        return null;
    }

    const handleSave = async () => {
        const model = presenter.vm.model;
        const isPublishable = isPublishingEnabled(model);

        const isNew = presenter.vm.isNewEntry;
        const saved = await presenter.saveRevision({ skipValidation: isPublishable });
        if (saved) {
            if (isNew && presenter.vm.entry) {
                listPresenter.selectEntry(presenter.vm.entry.id);
            }
            showSuccessToast({
                title: `${presenter.vm.entry?.meta?.title || "Entry"} saved successfully!`
            });
        }
    };

    return (
        <Button
            variant={"secondary"}
            data-testid={"cms-content-save-content-button"}
            onClick={handleSave}
            text={"Save"}
        />
    );
});
