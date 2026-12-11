import React from "react";
import { Container } from "@webiny/di";
import { DiContainerProvider } from "@webiny/app-admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import { PreviewDomainRepository } from "@webiny/frontend-settings/exports/admin.js";
import { SampleFrontendFeature } from "../SampleFrontend/feature.js";
import type { FakePreviewDomain } from "./FakePreviewDomain.js";

/**
 * A render wrapper with the sample frontend presenter in DI, reading the given fake preview domain.
 * Also provides the admin UI, whose Alert reads its markdown compiler from the provider.
 */
export const createSampleFrontendWrapper = (domain: FakePreviewDomain) => {
    const container = new Container();
    container.registerInstance(PreviewDomainRepository, domain);
    SampleFrontendFeature.register(container);

    const SampleFrontendProvider = ({ children }: { children: React.ReactNode }) => (
        <AdminUiProvider>
            <DiContainerProvider container={container}>{children}</DiContainerProvider>
        </AdminUiProvider>
    );

    return SampleFrontendProvider;
};
