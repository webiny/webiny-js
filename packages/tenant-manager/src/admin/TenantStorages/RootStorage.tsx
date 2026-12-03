import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import type { TenantStorageListPresenter } from "./abstractions.js";

interface RootStorageProps {
    presenter: TenantStorageListPresenter.Interface;
}

/** Root's storage, read-only, in the sidebar's tenant menu: always the deploy's default storage. */
export const RootStorage = createReactiveComponent(({ presenter }: RootStorageProps) => {
    const label = presenter.vm.rootStorageLabel;
    if (!label) {
        return null;
    }

    return (
        <div
            className={"px-sm-extra py-xs text-sm text-neutral-muted"}
            data-testid={"tenant-manager.root-storage"}
        >
            Storage: {label}
        </div>
    );
});
