import React, { useEffect } from "react";
import { Alert } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app";
import { useRoute } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Routes } from "~/admin/routes.js";
import { ConsentCard } from "~/admin/presentation/consent/ConsentCard.js";
import { ConsentLayout } from "~/admin/presentation/consent/ConsentLayout.js";
import { ConsentLoading } from "~/admin/presentation/consent/ConsentLoading.js";
import { AuthorizePresenterFeature } from "./feature.js";

/**
 * Admin's consent screen for `webinyctl login`: the API's `/oauth/authorize` redirects here with
 * the request's id, after the person signed in with the project's IdP.
 */
export const AuthorizeScreen = createReactiveComponent(function AuthorizeScreen() {
    const { presenter } = useFeature(AuthorizePresenterFeature);
    const { route } = useRoute(Routes.Authorize);
    const requestId = route?.params?.request;

    useEffect(() => {
        presenter.init(requestId);
        return () => presenter.dispose();
    }, [requestId]);

    const { vm } = presenter;

    if (vm.status === "consent" && vm.consent) {
        return (
            <ConsentLayout title={`Allow ${vm.consent.clientName}?`}>
                <ConsentCard consent={vm.consent} error={vm.error} presenter={presenter} />
            </ConsentLayout>
        );
    }

    if (vm.status === "error") {
        return (
            <ConsentLayout title={"Can't continue this login"}>
                <Alert type={"danger"}>{vm.error}</Alert>
            </ConsentLayout>
        );
    }

    if (vm.status === "leaving") {
        return (
            <ConsentLayout title={"Done"}>
                <ConsentLoading text={vm.leavingMessage ?? ""} />
            </ConsentLayout>
        );
    }

    return (
        <ConsentLayout title={"Sign-in request"}>
            <ConsentLoading text={"Loading the sign-in request..."} />
        </ConsentLayout>
    );
});
