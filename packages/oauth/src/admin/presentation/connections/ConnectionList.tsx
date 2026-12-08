import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Card } from "@webiny/admin-ui";
import { Loader } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { IConnectionListPresenter } from "./abstractions.js";
import { RevokeConnectionDialog } from "./RevokeConnectionDialog.js";

export interface ConnectionListProps {
    presenter: IConnectionListPresenter;
}

/** The connections of a Connected apps page, each with its Revoke button. */
export const ConnectionList = createReactiveComponent(function ConnectionList({
    presenter
}: ConnectionListProps) {
    const { status, rows, emptyMessage, error, notice, revoking } = presenter.vm;

    return (
        <div className={"flex flex-col gap-md"}>
            {notice ? <Alert type={"success"}>{notice}</Alert> : null}
            {error ? <Alert type={"danger"}>{error}</Alert> : null}
            {status === "loading" && rows.length === 0 ? <Loader size={"md"} /> : null}
            {status === "ready" && rows.length === 0 ? (
                <Text as={"div"} className={"text-neutral-strong"}>
                    {emptyMessage}
                </Text>
            ) : null}
            {rows.map(row => (
                <Card
                    key={row.id}
                    title={row.appName}
                    description={row.returnsTo}
                    actions={
                        <Button
                            text={"Revoke"}
                            variant={"secondary"}
                            disabled={revoking}
                            onClick={() => presenter.requestRevoke(row.id)}
                        />
                    }
                    data-testid={"oauth-connection"}
                >
                    <div className={"flex flex-col gap-xs"}>
                        {row.user ? <Text as={"div"}>For {row.user}</Text> : null}
                        <Text as={"div"}>Tenants: {row.tenants}</Text>
                        <Text as={"div"} size={"sm"} className={"text-neutral-strong"}>
                            {row.approved} · {row.lastUsed} · {row.expiry}
                        </Text>
                    </div>
                </Card>
            ))}
            <RevokeConnectionDialog presenter={presenter} />
        </div>
    );
});
