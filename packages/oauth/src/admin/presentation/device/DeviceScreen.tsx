import React, { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { useRoute } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Routes } from "~/admin/routes.js";
import { ConsentCard } from "~/admin/presentation/consent/ConsentCard.js";
import { ConsentLayout } from "~/admin/presentation/consent/ConsentLayout.js";
import { ConsentLoading } from "~/admin/presentation/consent/ConsentLoading.js";
import { DeviceCodeForm } from "./DeviceCodeForm.js";
import { DeviceDone } from "./DeviceDone.js";
import { DevicePresenterFeature } from "./feature.js";

/**
 * Admin's Device page, for a login started on a device without a browser: the person enters the code the device
 * shows (or follows the link with the code in it), then allows or denies the login.
 */
export const DeviceScreen = createReactiveComponent(function DeviceScreen() {
    const { presenter } = useFeature(DevicePresenterFeature);
    const { route } = useRoute(Routes.Device);
    const userCode = route?.params?.user_code;

    useEffect(() => {
        presenter.init(userCode);
        return () => presenter.dispose();
    }, [userCode]);

    const { vm } = presenter;

    if (vm.status === "consent" && vm.consent) {
        return (
            <ConsentLayout title={`Allow ${vm.consent.clientName}?`}>
                <ConsentCard consent={vm.consent} error={vm.error} presenter={presenter} />
            </ConsentLayout>
        );
    }

    if (vm.status === "approved" || vm.status === "denied") {
        return (
            <ConsentLayout title={"Connect a device"}>
                <DeviceDone presenter={presenter} />
            </ConsentLayout>
        );
    }

    if (vm.status === "loading") {
        return (
            <ConsentLayout title={"Connect a device"}>
                <ConsentLoading text={"Looking up the code..."} />
            </ConsentLayout>
        );
    }

    return (
        <ConsentLayout title={"Connect a device"}>
            <DeviceCodeForm presenter={presenter} />
        </ConsentLayout>
    );
});
