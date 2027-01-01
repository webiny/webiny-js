import React from "react";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import type { IHydratedProjectConfig } from "@webiny/project/abstractions/models/index.js";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import { ProjectConfigModel } from "@webiny/project/models/ProjectConfigModel.js";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

export const renderProjectConfig = async (
    children: React.ReactNode
): Promise<IProjectConfigModel> => {
    const Extensions = () => <>{children}</>;
    const rendered: Record<string, unknown> = await renderExtensions({ Extensions, sdkParams });

    const hydrated: Record<string, unknown> = {};
    for (const [type, value] of Object.entries(rendered)) {
        const entries = Array.isArray(value) ? value : [value];
        hydrated[type] = entries.map(params => ({ params }));
    }
    return ProjectConfigModel.create(hydrated as IHydratedProjectConfig, { undefinedTypes: [] });
};
