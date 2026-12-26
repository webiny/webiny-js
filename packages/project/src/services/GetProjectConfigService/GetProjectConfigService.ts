import { createImplementation } from "@webiny/di";
import {
    GetProjectConfigService,
    GetProjectService,
    LoggerService,
    ProjectSdkParamsService
} from "~/abstractions/index.js";
import {
    type ExtensionDto,
    type ExtensionType,
    type IHydratedProjectConfig,
    type IProjectConfigDto
} from "~/abstractions/models/index.js";
import { ExtensionDefinitions as ExtensionDefinitionsExtension } from "~/extensions/ExtensionDefinitions.js";
import { ExtensionInstanceModel } from "~/defineExtension/index.js";
import { ProjectConfigModel } from "~/models/ProjectConfigModel.js";
import { toImportSpecifier } from "~/utils/index.js";
import { traceAsync } from "~/utils/trace/index.js";
import { renderConfig } from "./renderConfig.js";
import { getRenderCacheKey } from "./getRenderCacheKey.js";

export class DefaultGetProjectConfigService implements GetProjectConfigService.Interface {
    cachedRenderedConfigs: Record<string, IProjectConfigDto> = {};

    constructor(
        private readonly getProjectService: GetProjectService.Interface,
        private readonly projectSdkParamsService: ProjectSdkParamsService.Interface,
        private readonly loggerService: LoggerService.Interface
    ) {}

    async execute(
        params: GetProjectConfigService.Params = {}
    ): Promise<GetProjectConfigService.Result> {
        const project = this.getProjectService.execute();

        const cacheKey = getRenderCacheKey(params.renderArgs);
        if (!this.cachedRenderedConfigs[cacheKey]) {
            this.loggerService.info(
                { renderArgs: params.renderArgs },
                `Rendering project config...`
            );

            try {
                const projectSdkParams = this.projectSdkParamsService.get();
                this.cachedRenderedConfigs[cacheKey] = await traceAsync(
                    "render project config",
                    () => {
                        return renderConfig({
                            project,
                            sdkParams: projectSdkParams
                        });
                    }
                );
            } catch (err) {
                this.loggerService.error(
                    { err },
                    `There was an error while rendering the project config. `
                );

                const context = `An error occurred while rendering "webiny.config.tsx" config file:`;

                /*
                 * The original error is rethrown rather than wrapped, so its stack still points at
                 * the line in the config that failed. Wrapping it in a new `Error` would replace
                 * that stack with this one, and passing it as `cause` would not help either, since
                 * the CLI unwraps `cause` and would report the inner message without this context.
                 */
                if (err instanceof Error) {
                    err.message = `${context}\n${err.message}`;
                    throw err;
                }

                throw new Error(`${context}\n${String(err)}`);
            }
        } else {
            this.loggerService.info(
                { renderArgs: params.renderArgs },
                `Skipping rendering project config (cache hit)...`
            );
        }

        const renderedConfig = this.cachedRenderedConfigs[cacheKey];
        this.loggerService.debug({ config: renderedConfig }, `Project config rendering complete.`);

        const { hydratedConfig, undefinedTypes } = await traceAsync(
            "hydrate project config",
            () => {
                return this.hydrateConfig(renderedConfig, params);
            }
        );
        this.loggerService.debug({ config: hydratedConfig }, `Project config hydration complete.`);

        // Reading one of the dropped types throws, so code can't mistake it for an absent extension.
        const model = ProjectConfigModel.create(hydratedConfig, { undefinedTypes });

        return model;
    }

    private async hydrateConfig(
        configDto: IProjectConfigDto,
        params: GetProjectConfigService.Params
    ): Promise<{ hydratedConfig: IHydratedProjectConfig; undefinedTypes: ExtensionType[] }> {
        const projectSdkParams = this.projectSdkParamsService.get();
        const project = this.getProjectService.execute();

        const importFromPath = (filePath: string) => {
            let importPath: string;
            if (filePath.startsWith("/extensions/")) {
                // Resolve from project root.
                importPath = project.paths.rootFolder.join(filePath).toString();
            } else {
                // Treat as absolute path.
                importPath = filePath;
            }

            return import(toImportSpecifier(importPath));
        };

        const tagsFilters = params?.tags || {};

        // Exclude extra extension definitions because we are handling these separately.
        const extensionDefinitionsType = ExtensionDefinitionsExtension.def.type;

        const extensionsTypes = Object.keys(configDto).filter(
            key => key !== extensionDefinitionsType
        ) as ExtensionType[];

        const allExtensionDefinitions = projectSdkParams.extensions;

        // Extra definitions registered via config (e.g. `packages/project-aws/src/Webiny.tsx`).
        const extensionDefinitionsExtensions = (configDto[extensionDefinitionsType] ||
            []) as ExtensionDto[];

        for (const ext of extensionDefinitionsExtensions) {
            // Load the extension from give `src`.
            const { default: importedExtensionDefinitions } = await importFromPath(ext.src);

            allExtensionDefinitions?.push(...importedExtensionDefinitions);
        }

        this.loggerService.info({ scopesFilter: tagsFilters }, `Hydrating project config...`);

        // Rendered types with no definition. Wrappers that only render other extensions (e.g.
        // `<Cognito>`) land here harmlessly: nothing reads them back by type.
        const undefinedTypes: ExtensionType[] = [];

        const hydratedConfig = extensionsTypes.reduce<IHydratedProjectConfig>(
            (acc, extensionType: ExtensionType) => {
                const oneOrMoreExtensions = configDto[extensionType];
                const extensionsArray = Array.isArray(oneOrMoreExtensions)
                    ? [...oneOrMoreExtensions]
                    : [oneOrMoreExtensions];

                const extDef = projectSdkParams.extensions?.find(e => {
                    return e.type === extensionType;
                });

                if (!extDef) {
                    this.loggerService.warn(
                        `Could not find extension definition for type: ${extensionType}. Skipping...`
                    );
                    undefinedTypes.push(extensionType);
                    return acc;
                }

                const matchedExtensions = extensionsArray
                    .map(extensionParams => {
                        if (Object.keys(tagsFilters).length > 0) {
                            const extDefTags = extDef.tags;

                            const hasMatchingTags = Object.keys(tagsFilters).every(tag => {
                                const filterValue = tagsFilters[tag];
                                const extDefValue = extDefTags[tag];

                                // Otherwise, check for strict equality.
                                return extDefValue === filterValue;
                            });

                            if (!hasMatchingTags) {
                                return null;
                            }
                        }

                        return new ExtensionInstanceModel(extDef, extensionParams, { project });
                    })
                    .filter(Boolean) as ExtensionInstanceModel<any>[];

                if (matchedExtensions.length > 0) {
                    acc[extensionType] = matchedExtensions;
                }

                return acc;
            },
            {} as IHydratedProjectConfig
        );

        return { hydratedConfig, undefinedTypes };
    }
}

export const getProjectConfigService = createImplementation({
    abstraction: GetProjectConfigService,
    implementation: DefaultGetProjectConfigService,
    dependencies: [GetProjectService, ProjectSdkParamsService, LoggerService]
});
