import React from "react";
import type { Container } from "@webiny/di";
import { plugins } from "@webiny/plugins";
import { App, DiContainerProvider } from "@webiny/app";
import { Base } from "./Base.js";
import { createUiStateProvider } from "./providers/UiStateProvider.js";
import { createAdminUiStateProvider } from "./providers/AdminUiStateProvider.js";
import { createUiProviders } from "./providers/UiProviders.js";
import { createDialogsProvider } from "~/components/Dialogs/DialogsContext.js";
import { createDrawersProvider } from "~/components/Drawers/DrawersContext.js";
import { DefaultIcons, IconPickerConfigProvider } from "~/components/IconPicker/config/index.js";
import { createRootContainer } from "~/base/createRootContainer.js";
import { FeatureFlagsProvider } from "~/presentation/featureFlags/FeatureFlagsProvider.js";
import { createTenancyProvider } from "~/presentation/tenancy/createTenancyProvider.js";
import { TelemetryAdminAppStart } from "./TelemetryAdminAppStart.js";
import { SecurityFeature } from "~/features/security/SecurityFeature.js";
import { AssumePermissionsFeature } from "~/features/assumePermissions/index.js";
import { AssumePermissionsPresenterFeature } from "~/presentation/assumePermissions/feature.js";
import { BannersPresenterFeature } from "~/presentation/banners/feature.js";
import { TenantSwitcherFeature } from "~/features/tenantSwitcher/feature.js";
import { TenantSwitcherPresenterFeature } from "~/presentation/tenantSwitcher/feature.js";
import { DebuggerFeature } from "~/features/debugger/feature.js";
import { DebuggerPresenterFeature } from "~/presentation/debugger/feature.js";
import { FormModelFeature } from "~/features/formModel/feature.js";
import type { PluginCollection } from "@webiny/plugins/types.js";
import { AdminConfigPlugin, AdminConfigProvider } from "~/config/AdminConfig.js";
import { WebinySdkFeature } from "~/features/webinySdk/feature.js";
import { DateFormatterFeature } from "~/features/dateFormatter/feature.js";
import { StringFormatterFeature } from "~/features/stringFormatter/feature.js";
import { ListPresenterFeature } from "~/presentation/listPresenter/index.js";
import { SortableFeature } from "~/presentation/sortable/index.js";
import { NotificationsRenderer } from "~/features/notifications/NotificationsRenderer.js";
import { ListCustomIconsFeature } from "~/features/iconPicker/listCustomIcons/feature.js";
import { CustomIconsPresenterFeature } from "~/presentation/iconPicker/customIcons/feature.js";
import { CommandPaletteFeature } from "~/presentation/commandPalette/index.js";
import { AdminAssistantFeature } from "~/features/adminAssistant/index.js";
import { AssistantPageContextFeature } from "~/features/assistantPageContext/index.js";
import { AssistantClientToolsFeature } from "~/features/assistantClientTools/index.js";
import { AssistantComposerControlsFeature } from "~/features/assistantComposerControls/index.js";
import { AiChatsFeature } from "~/features/aiChats/index.js";
import { UploadUserFileFeature } from "~/features/userUpload/index.js";
import { AiChatsPanelFeature } from "~/presentation/aiChats/index.js";
import { AdminCommandsFeature } from "~/presentation/commandPalette/commands/feature.js";
import { PasswordPolicyFeature } from "~/features/adminUsers/passwordPolicy/index.js";
import { readPasswordPolicyRules } from "~/features/adminUsers/passwordPolicy/index.js";
import { RuntimeConfigFeature } from "@webiny/app/features/runtimeConfig/feature.js";

export interface AdminProps {
    createLegacyPlugins?: (container: Container) => PluginCollection;
    children?: React.ReactNode;
}

const container = createRootContainer();

export const Admin = ({ children, createLegacyPlugins }: AdminProps) => {
    if (createLegacyPlugins) {
        plugins.register(...createLegacyPlugins(container));
    }

    SecurityFeature.register(container);
    // After SecurityFeature: the use case re-runs the login query through its LogInRepository.
    AssumePermissionsFeature.register(container);
    /*
     * The header control renders from the Layout, which mounts before the Admin config tree, so
     * its presenter cannot be registered through RegisterFeature down there: a useFeature() miss
     * throws, and the error boundary keeps the subtree dead even once the registration arrives.
     * Registering here also keeps the features layer from importing the presentation layer.
     */
    AssumePermissionsPresenterFeature.register(container);
    // The Layout renders the banner bar, so its presenter has to exist before the Layout mounts.
    BannersPresenterFeature.register(container);
    // The navigation renders the tenant switcher, so it has to exist before the Layout mounts.
    TenantSwitcherFeature.register(container);
    TenantSwitcherPresenterFeature.register(container);
    /*
     * Here rather than in the config tree for two reasons: the response handler has to exist
     * before the first GraphQL request, and the Layout renders the header indicator, so its
     * presenter has to exist before the Layout mounts.
     */
    DebuggerFeature.register(container);
    DebuggerPresenterFeature.register(container);
    DateFormatterFeature.register(container);
    StringFormatterFeature.register(container);
    FormModelFeature.register(container);
    WebinySdkFeature.register(container);
    // Uploads a file without File Manager, for any screen that offers a plain file input.
    UploadUserFileFeature.register(container);
    ListPresenterFeature.register(container);
    ListCustomIconsFeature.register(container);
    CustomIconsPresenterFeature.register(container);
    AiChatsFeature.register(container);
    AssistantPageContextFeature.register(container);
    AssistantClientToolsFeature.register(container);
    AssistantComposerControlsFeature.register(container);
    AdminAssistantFeature.register(container);
    AiChatsPanelFeature.register(container);
    CommandPaletteFeature.register(container);
    AdminCommandsFeature.register(container);
    SortableFeature.register(container);
    /*
     * Here because the install wizard's admin step needs it, and the wizard renders before any
     * identity provider extension is mounted. The user forms and the login screens use it too.
     */
    const runtimeConfig = RuntimeConfigFeature.resolve(container);
    const passwordPolicyRules = readPasswordPolicyRules(runtimeConfig);
    PasswordPolicyFeature.register(container, passwordPolicyRules);

    const UIProviders = createUiProviders();
    const UiStateProvider = createUiStateProvider();
    const AdminUiStateProvider = createAdminUiStateProvider();
    const DialogsProvider = createDialogsProvider();
    const DrawersProvider = createDrawersProvider();
    const TenancyProvider = createTenancyProvider();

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
};
