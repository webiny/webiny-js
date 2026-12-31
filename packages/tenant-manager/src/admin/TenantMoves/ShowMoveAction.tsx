import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app-admin";
import { ContentEntryListConfig } from "@webiny/app-headless-cms/exports/admin/cms/entry/list.js";
import { ReactComponent as MoveIcon } from "@webiny/icons/swap_horiz.svg";
import type { TenantEntry } from "~/admin/types.js";
import { TenantMovesFeature } from "./feature.js";

const { Browser } = ContentEntryListConfig;
const { useTableRow } = Browser.Table.Column;

/* Also for a move that ended, which the Storage column no longer mentions. */
export const ShowMoveAction = createReactiveComponent(function ShowMoveAction() {
    const { row } = useTableRow<TenantEntry>();
    const { listPresenter, panelPresenter } = useFeature(TenantMovesFeature);

    if (!listPresenter.hasMove(row.data)) {
        return null;
    }

    return (
        <Browser.Entry.Action.OptionsMenuItem
            icon={<MoveIcon />}
            label={"Show last move"}
            onAction={() => panelPresenter.open(row.data)}
            data-testid={"tenant-manager.show-move"}
        />
    );
});
