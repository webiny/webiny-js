import React from "react";
import { TrashBinListConfig } from "../configs/index.js";
import { BulkActionsRestoreItems } from "./BulkActions/index.js";
import { BulkActionsDeleteItems } from "./BulkActions/index.js";
import { CellActions } from "./Cells/index.js";
import { CellCreatedBy } from "./Cells/index.js";
import { CellDeletedBy } from "./Cells/index.js";
import { CellDeletedOn } from "./Cells/index.js";
import { CellTitle } from "./Cells/index.js";
import { DeleteItemAction } from "./Actions/index.js";
import { RestoreItemAction } from "./Actions/index.js";

const { Browser } = TrashBinListConfig;

export const TrashBinConfigs = () => {
    return (
        <>
            <TrashBinListConfig>
                <Browser.Table.Column
                    name={"name"}
                    header={"Name"}
                    cell={<CellTitle />}
                    sortable={true}
                    hideable={false}
                    size={200}
                />
                <Browser.Table.Column
                    name={"createdBy"}
                    header={"Author"}
                    cell={<CellCreatedBy />}
                />
                <Browser.Table.Column
                    name={"deletedBy"}
                    header={"Deleted by"}
                    cell={<CellDeletedBy />}
                />
                <Browser.Table.Column
                    name={"deletedOn"}
                    header={"Deleted on"}
                    cell={<CellDeletedOn />}
                    sortable={true}
                />
                <Browser.Table.Column
                    name={"actions"}
                    header={""}
                    cell={<CellActions />}
                    size={56}
                    truncate={false}
                    className={"flex justify-center"}
                    hideable={false}
                    resizable={false}
                />
                <Browser.Table.Sorting name={"deletedOn"} field={"deletedOn"} order={"desc"} />
                <Browser.BulkAction name={"restore"} element={<BulkActionsRestoreItems />} />
                <Browser.BulkAction name={"delete"} element={<BulkActionsDeleteItems />} />
                <Browser.EntryAction name={"restore"} element={<RestoreItemAction />} />
                <Browser.EntryAction name={"delete"} element={<DeleteItemAction />} />
            </TrashBinListConfig>
        </>
    );
};
