import React, { memo } from "react";
import { Menus } from "./Base/Menus.js";
import { RoutesConfig } from "./Base/RoutesConfig.js";
import { Tenant } from "./Base/Tenant.js";
import { UserMenu } from "./Base/UserMenu.js";
import { LexicalPreset } from "./Base/LexicalPreset.js";
import { DefaultFieldRenderers } from "./Base/DefaultFieldRenderers.js";
import { DefaultLayoutRenderers } from "./Base/DefaultLayoutRenderers.js";
import { DefaultLexicalEditorConfig } from "~/components/LexicalEditor/DefaultLexicalEditorConfig.js";
import { ThemeModeApplier } from "./Base/ThemeMode/ThemeModeApplier.js";
import { AccessManagementExtension } from "~/modules/AccessManagementExtension.js";
import { DebuggerExtension } from "~/modules/DebuggerExtension.js";
import { ProjectStatusBanner } from "~/presentation/projectStatus/components/ProjectStatusBanner.js";

const BaseExtension = () => {
    return (
        <>
            <ThemeModeApplier />
            <Tenant />
            <Menus />
            <UserMenu />
            <RoutesConfig />
            <LexicalPreset />
            <DefaultFieldRenderers />
            <DefaultLayoutRenderers />
            <DefaultLexicalEditorConfig />
            <AccessManagementExtension />
            <DebuggerExtension />
            <ProjectStatusBanner />
        </>
    );
};

export const Base = memo(BaseExtension);
