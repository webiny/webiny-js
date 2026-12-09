import React from "react";
import { observer } from "mobx-react-lite";
import { Button } from "@webiny/admin-ui";
import { DisabledWithReason } from "../../MenuList/components/DisabledWithReason.js";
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
    const reason = vm.rebuildAllDisabledReason;
    const button = (
        <Button
            variant={"secondary"}
            text={REBUILD_ALL_TEXT}
            disabled={reason !== null}
            onClick={() => void presenter.rebuildAll()}
        />
    );
    if (reason === null) {
        return <div className={"flex justify-end"}>{button}</div>;
    }
    return (
        <div className={"flex justify-end"}>
            <DisabledWithReason reason={reason}>{button}</DisabledWithReason>
        </div>
    );
});
