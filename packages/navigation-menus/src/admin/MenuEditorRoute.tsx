import React from "react";
import { useRoute } from "@webiny/app/exports/admin/router.js";
import { MenuEditorView } from "./presentation/MenuEditor/components/MenuEditorView.js";
import { Routes } from "./routes.js";

export const MenuEditorRoute = () => {
    const { route } = useRoute(Routes.Editor);
    return (
        <MenuEditorView
            menuId={route.params.menuId}
            revision={route.params.revision ?? null}
            drawer={route.params.drawer ?? null}
        />
    );
};
