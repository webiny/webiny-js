import React from "react";
import { useEffect } from "react";
import { Banner } from "@webiny/app-admin";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app-admin";
import { DataSyncFeature } from "./feature.js";

/* Mounted outside every permission gate: everybody in the tenant has to know. */
export const DataSyncBanner = createReactiveComponent(() => {
    const { presenter } = useFeature(DataSyncFeature);

    useEffect(() => {
        presenter.init();
        return () => presenter.dispose();
    }, [presenter]);

    const { banner } = presenter.vm;
    if (!banner) {
        return null;
    }

    const reload = { label: "Reload", onClick: presenter.reload };

    return (
        <Banner
            id={banner.id}
            variant={banner.variant}
            message={banner.message}
            dismissible={banner.dismissible}
            action={banner.canReload ? reload : undefined}
        />
    );
});
