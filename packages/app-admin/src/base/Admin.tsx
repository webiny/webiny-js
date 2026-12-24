import React from "react";
import { useEffect } from "react";
import { useState } from "react";
import { observer } from "mobx-react-lite";
import type { Container } from "@webiny/di";
import { App, DiContainerProvider } from "@webiny/app";
import { Base } from "./Base.js";
import { createUiStateProvider } from "./providers/UiStateProvider.js";
import { createAdminUiStateProvider } from "./providers/AdminUiStateProvider.js";
import { createUiProviders } from "./providers/UiProviders.js";
import { createDialogsProvider } from "~/components/Dialogs/DialogsContext.js";
import { createDrawersProvider } from "~/components/Drawers/DrawersContext.js";
import { DefaultIcons, IconPickerConfigProvider } from "~/components/IconPicker/config/index.js";
import { FeatureFlagsProvider } from "~/presentation/featureFlags/FeatureFlagsProvider.js";
import { createTenancyProvider } from "~/presentation/tenancy/createTenancyProvider.js";
import { createProjectStatusProvider } from "~/presentation/projectStatus/createProjectStatusProvider.js";
import { TelemetryAdminAppStart } from "./TelemetryAdminAppStart.js";
import type { PluginCollection } from "@webiny/plugins/types.js";
import { AdminConfigPlugin, AdminConfigProvider } from "~/config/AdminConfig.js";
import { NotificationsRenderer } from "~/features/notifications/NotificationsRenderer.js";
import { AdminStartupPresenter } from "./AdminStartupPresenter.js";
import { AdminConfigError } from "./AdminConfigError.js";

export interface AdminProps {
    createLegacyPlugins?: (container: Container) => PluginCollection;
    children?: React.ReactNode;
}

/**
 * Loads `config.json` first and renders nothing until it has: the root container, and everything
 * the app looks up in it, is built from those values. See `AdminStartupPresenter`.
 */
export const Admin = observer(({ children, createLegacyPlugins }: AdminProps) => {
    const [presenter] = useState(() => new AdminStartupPresenter(createLegacyPlugins));

    useEffect(() => {
        presenter.start();
    }, []);

    const { status, error, container } = presenter.vm;

    if (status === "failed") {
        return <AdminConfigError error={error} onRetry={presenter.start} />;
    }

    if (!container) {
        return null;
    }

    const UIProviders = createUiProviders();
    const UiStateProvider = createUiStateProvider();
    const AdminUiStateProvider = createAdminUiStateProvider();
    const DialogsProvider = createDialogsProvider();
    const DrawersProvider = createDrawersProvider();
    const TenancyProvider = createTenancyProvider();
    const ProjectStatusProvider = createProjectStatusProvider();

    return (
        <DiContainerProvider container={container}>
            <TelemetryAdminAppStart />
            <FeatureFlagsProvider>
                <App
                    plugins={[AdminConfigPlugin]}
                    routes={[]}
                    providers={[
                        AdminConfigProvider,
                        UIProviders,
                        ProjectStatusProvider,
                        UiStateProvider,
                        DialogsProvider,
                        DrawersProvider,
                        IconPickerConfigProvider,
                        AdminUiStateProvider,
                        TenancyProvider
                    ]}
                >
                    <Base />
                    <DefaultIcons />
                    <NotificationsRenderer />
                    {children}
                </App>
            </FeatureFlagsProvider>
        </DiContainerProvider>
    );
});
