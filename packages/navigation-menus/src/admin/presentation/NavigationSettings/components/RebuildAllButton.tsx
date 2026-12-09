import React from "react";
import { observer } from "mobx-react-lite";
import { Button } from "@webiny/admin-ui";
import type { INavigationSettingsPresenter } from "../abstractions.js";

const REBUILD_ALL_TEXT = "Rebuild all menus";

interface RebuildAllButtonProps {
    presenter: INavigationSettingsPresenter;
}

/** Retries every menu build, also a dispatcher that stopped. Only for those who can edit settings. */
export const RebuildAllButton = observer(({ presenter }: RebuildAllButtonProps) => {
    const { vm } = presenter;
    if (!vm.canEdit) {
        return null;
    }
    return (
        <div className={"flex justify-end"}>
            <Button
                variant={"secondary"}
                text={REBUILD_ALL_TEXT}
                disabled={vm.rebuildAllDisabledReason !== null}
                onClick={() => void presenter.rebuildAll()}
            />
        </div>
    );
});
