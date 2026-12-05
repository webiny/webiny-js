import React from "react";
import { useDialogs } from "@webiny/app-admin";
import { IntegrationsSettings } from "./IntegrationsSettings.js";
import { useEcommerceApiProvider } from "~/features/index.js";
import { useFeature } from "@webiny/app";
import { useToast } from "@webiny/admin-ui";
import { GetEcommerceSettingsFeature } from "~/features/ecommerce/settings/getSettings/index.js";
import { UpdateEcommerceSettingsFeature } from "~/features/ecommerce/settings/updateSettings/index.js";

export const useIntegrationsDialog = () => {
    const { showSuccessToast } = useToast();
    const dialogs = useDialogs();
    const provider = useEcommerceApiProvider();
    const manifests = provider.getApiManifests();
    const { useCase: getSettings } = useFeature(GetEcommerceSettingsFeature);
    const { useCase: updateSettings } = useFeature(UpdateEcommerceSettingsFeature);

    const noIntegrations = manifests.length === 0;

    const showIntegrationsDialog = () => {
        dialogs.showDialog({
            title: `Website Builder Integrations`,
            formData: async () => {
                const result = await getSettings.execute();
                if (result.isFail()) {
                    // The dialog's `formData` rejects on failure.
                    throw result.error;
                }
                return result.value;
            },
            description: "Configure your website builder integrations here.",
            acceptLabel: noIntegrations ? null : "Save Settings",
            cancelLabel: noIntegrations ? "Close" : "Cancel",
            content: <IntegrationsSettings manifests={manifests} />,
            onAccept: async data => {
                const result = await updateSettings.execute(data);
                if (result.isFail()) {
                    // The dialog shows a rejected `onAccept`'s message, as before.
                    throw result.error;
                }
                showSuccessToast({
                    title: "Success!",
                    description: "Integrations settings were saved successfully.",
                    duration: 3000
                });
            }
        });
    };

    return { showIntegrationsDialog };
};
