import React from "react";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";
import type { IProjectModel } from "@webiny/project/abstractions/models/index.js";
import { PathModel } from "@webiny/project/models/PathModel.js";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import type {
    IHydratedProjectConfig,
    IProjectConfigModel
} from "@webiny/project/abstractions/models/index.js";
import { DatabaseSetup, ExtensionDefinitions } from "@webiny/project/extensions/index.js";
import { ProjectConfigModel } from "@webiny/project/models/ProjectConfigModel.js";
import projectAwsDefinitions from "~/extensions/ProjectAws/definitions.js";
import awsExtensionDefinitions from "~/extensions/definitions.js";
// Registering the implementations makes the specs of `@webiny/project-extensions-aws` render this
// package's components, as `ProjectAws` does.
import "~/extensions/registerExtensionImplementations.js";

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

// What schema functions are built with while the config renders (`zodSrcPath` reads its paths).
const project = {
    name: "test-project",
    paths: {
        rootFolder: PathModel.from(process.cwd()),
        tsConfigFile: PathModel.from(`${process.cwd()}/tsconfig.json`)
    }
} as unknown as IProjectModel;

/*
 * Renders a config the way `getProjectConfig` does in an AWS project, and returns the collected
 * properties. Set `WEBINY_HOSTING_TYPE=aws` first.
 */
export const renderAwsConfig = async (children: React.ReactNode) => {
    const Extensions = () => (
        <>
            {/* What `ProjectAws` renders before the project's own config. */}
            <DatabaseSetup setupName="ddb" />
            {children}
        </>
    );
    return (await renderExtensions({ Extensions, sdkParams, project })) as Record<string, any>;
};

// The definitions the project SDK knows in an AWS project: what `ProjectAws` registers.
const AWS_DEFINITION_TYPES = new Set(
    [...projectAwsDefinitions, ...awsExtensionDefinitions].map(def => def.type)
);

/*
 * The rendered properties as the project config model the Pulumi apps read. Like the real reader,
 * it drops a type with no registered definition, and reading one back throws. Pass the extra
 * definitions a test's config registers (`<ExtensionDefinitions>`) as `definitions`.
 */
export const toProjectConfig = (
    config: Record<string, any>,
    definitions: Array<{ type: string }> = []
) => {
    const known = new Set([...AWS_DEFINITION_TYPES, ...definitions.map(def => def.type)]);
    const hydrated: Record<string, unknown> = {};
    const undefinedTypes: string[] = [];

    for (const [type, value] of Object.entries(config)) {
        if (type === ExtensionDefinitions.def.type) {
            continue;
        }
        if (!known.has(type)) {
            undefinedTypes.push(type);
            continue;
        }
        const instances = Array.isArray(value) ? value : [value];
        hydrated[type] = instances.map(params => ({ params }));
    }

    return ProjectConfigModel.create(hydrated as IHydratedProjectConfig, {
        undefinedTypes
    }) as IProjectConfigModel;
};

/* Sets `WEBINY_HOSTING_TYPE` for a test, and returns a function that puts it back. */
export const useHostingType = (hostingType: string) => {
    const original = process.env.WEBINY_HOSTING_TYPE;
    process.env.WEBINY_HOSTING_TYPE = hostingType;
    return () => {
        if (original === undefined) {
            delete process.env.WEBINY_HOSTING_TYPE;
        } else {
            process.env.WEBINY_HOSTING_TYPE = original;
        }
    };
};
