import React from "react";
import { PageEditorScheduleConfig } from "./components/index.js";
import { PagesConfig } from "./components/index.js";
import { PagesSidebarConfig } from "./components/index.js";
import { RedirectsConfig } from "./components/index.js";

export const WbScheduler = () => {
    return (
        <>
            <PageEditorScheduleConfig />
            <PagesConfig />
            <PagesSidebarConfig />
            <RedirectsConfig />
        </>
    );
};
