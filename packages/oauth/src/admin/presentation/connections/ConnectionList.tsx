import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { DataTable } from "@webiny/admin-ui";
import type { DataTableColumns } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { IConnectionListPresenter } from "./abstractions.js";
import type { IConnectionRowViewModel } from "./abstractions.js";
import { RevokeConnectionDialog } from "./RevokeConnectionDialog.js";

export interface ConnectionListProps {
    presenter: IConnectionListPresenter;
}

// The Revoke button's column has no field of its own on the row.
type ConnectionTableRow = IConnectionRowViewModel & { revoke?: never };

const muted = (value: string) => (
    <Text size={"sm"} className={"text-neutral-strong"}>
        {value}
    </Text>
);

/** The connections of a Connected apps page as a table, each row with its Revoke button. */
export const ConnectionList = createReactiveComponent(function ConnectionList({
    presenter
}: ConnectionListProps) {
    const { status, rows, showUser, emptyMessage, revoking } = presenter.vm;

    const columns: DataTableColumns<ConnectionTableRow> = {
        appName: {
            header: "App",
            cell: row => (
                <Text size={"sm"} className={"font-semibold"}>
                    {row.appName}
                </Text>
            ),
            size: 160
        },
        returnsTo: {
            header: "Returns to",
            cell: row => muted(row.returnsTo),
            size: 160
        },
        user: {
            header: "User",
            cell: row => (row.user ? <Text size={"sm"}>{row.user}</Text> : null),
            size: 220
        },
        tenants: {
            header: "Tenants",
            cell: row => <Text size={"sm"}>{row.tenants}</Text>,
            size: 180
        },
        approved: {
            header: "Approved",
            cell: row => muted(row.approved),
            size: 170
        },
        lastUsed: {
            header: "Last used",
            cell: row => muted(row.lastUsed),
            size: 170
        },
        expiry: {
            header: "Ends",
            cell: row => muted(row.expiry),
            size: 170
        },
        revoke: {
            header: " ",
            cell: row => (
                <Button
                    text={"Revoke"}
                    variant={"secondary"}
                    size={"sm"}
                    disabled={revoking}
                    onClick={() => presenter.requestRevoke(row.id)}
                />
            ),
            truncate: false,
            size: 100,
            enableHiding: false,
            enableResizing: false
        }
    };

    return (
        <div className={"flex flex-col gap-md"}>
            {status === "ready" && rows.length === 0 ? (
                <Text as={"div"} className={"text-neutral-strong"}>
                    {emptyMessage}
                </Text>
            ) : null}
            {/* A failed load shows no table: its error is a toast. */}
            {rows.length > 0 || status === "loading" ? (
                <DataTable<ConnectionTableRow>
                    columns={columns}
                    data={rows}
                    loading={status === "loading" && rows.length === 0}
                    columnVisibility={{ user: showUser }}
                    bordered
                />
            ) : null}
            <RevokeConnectionDialog presenter={presenter} />
        </div>
    );
});
