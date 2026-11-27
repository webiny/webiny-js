import React from "react";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { TenantStorageListPresenter } from "./abstractions.js";

interface RootStorageProps {
    presenter: TenantStorageListPresenter.Interface;
}

/** Root's storage, read-only: always the deploy's default storage. */
export const RootStorage = createReactiveComponent(({ presenter }: RootStorageProps) => {
    const label = presenter.vm.rootStorageLabel;
    if (!label) {
        return null;
    }

    return (
        <div className={"wby-px-md wby-py-sm"} data-testid={"tenant-manager.root-storage"}>
            <Text size={"sm"} className={"wby-text-neutral-strong"}>
                {"Root tenant storage: "}
                {label}
            </Text>
        </div>
    );
});
