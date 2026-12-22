import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "~/presentation/createReactiveComponent.js";
import { Banner } from "~/presentation/banners/components/Banner.js";
import { ProjectStatusPresenterFeature } from "../feature.js";

// Not dismissible: the message stays until WCP removes it from the license.
export const ProjectStatusBanner = createReactiveComponent(() => {
    const { presenter } = useFeature(ProjectStatusPresenterFeature);
    const { banner } = presenter.vm;

    if (!banner) {
        return null;
    }

    return <Banner id={"wcp-project-status"} variant={banner.variant} message={banner.message} />;
});
