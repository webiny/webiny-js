import React from "react";
import { RegisterFeature } from "@webiny/app-admin";
import { NotificationsFeature } from "./features/feature.js";
import { NotificationsPresenterFeature } from "./presentation/notifications/feature.js";
import { NotificationsHeaderDecorator } from "./presentation/notifications/components/NotificationsHeaderDecorator.js";

export const Extension = () => {
    return (
        <>
            <RegisterFeature feature={NotificationsFeature} />
            <RegisterFeature feature={NotificationsPresenterFeature} />
            <NotificationsHeaderDecorator />
        </>
    );
};
