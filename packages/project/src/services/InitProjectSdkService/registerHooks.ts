import { type IProjectModel } from "~/abstractions/models/index.js";
import { type IProjectConfigModel } from "~/abstractions/models/index.js";
import { Container } from "@webiny/di";
import { registerSrcExtensions } from "~/utils/index.js";
import { AdminAfterBuild as AdminAfterBuildExt } from "~/extensions/hooks/index.js";
import { AdminBeforeBuild as AdminBeforeBuildExt } from "~/extensions/hooks/index.js";
import { AdminBeforeWatch as AdminBeforeWatchExt } from "~/extensions/hooks/index.js";
import { AfterBuild as AfterBuildExt } from "~/extensions/hooks/index.js";
import { BeforeWatch as BeforeWatchExt } from "~/extensions/hooks/index.js";
import { ApiAfterBuild as ApiAfterBuildExt } from "~/extensions/hooks/index.js";
import { ApiBeforeBuild as ApiBeforeBuildExt } from "~/extensions/hooks/index.js";
import { ApiBeforeWatch as ApiBeforeWatchExt } from "~/extensions/hooks/index.js";
import { BeforeBuild as BeforeBuildExt } from "~/extensions/hooks/index.js";
import { CoreAfterBuild as CoreAfterBuildExt } from "~/extensions/hooks/index.js";
import { CoreBeforeBuild as CoreBeforeBuildExt } from "~/extensions/hooks/index.js";
import { CoreBeforeWatch as CoreBeforeWatchExt } from "~/extensions/hooks/index.js";

export const registerHooks = async (
    container: Container,
    projectExtensions: IProjectConfigModel,
    project: IProjectModel
) => {
    const hooksExtensions = [
        ...projectExtensions.extensionsByType(AdminAfterBuildExt),
        ...projectExtensions.extensionsByType(BeforeBuildExt),
        ...projectExtensions.extensionsByType(BeforeWatchExt),
        ...projectExtensions.extensionsByType(AfterBuildExt),
        ...projectExtensions.extensionsByType(AdminBeforeBuildExt),
        ...projectExtensions.extensionsByType(AdminBeforeWatchExt),
        ...projectExtensions.extensionsByType(ApiBeforeBuildExt),
        ...projectExtensions.extensionsByType(ApiBeforeWatchExt),
        ...projectExtensions.extensionsByType(ApiAfterBuildExt),
        ...projectExtensions.extensionsByType(CoreBeforeBuildExt),
        ...projectExtensions.extensionsByType(CoreBeforeWatchExt),
        ...projectExtensions.extensionsByType(CoreAfterBuildExt)
    ];

    await registerSrcExtensions(container, hooksExtensions, project);
};
