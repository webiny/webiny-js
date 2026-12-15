import React from "react";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import path from "path";
import type {
    IHydratedProjectConfig,
    IProjectConfigModel
} from "@webiny/project/abstractions/models/index.js";
import { DatabaseSetup, ExtensionDefinitions } from "@webiny/project/extensions/index.js";
import { ProjectConfigModel } from "@webiny/project/models/ProjectConfigModel.js";
import projectAwsDefinitions from "@webiny/project-aws/extensions/ProjectAws/definitions.js";
import awsExtensionDefinitions from "@webiny/project-aws/extensions/definitions.js";
import supabaseDefinitions from "~/definitions.js";

// This package's `src`, where `<Infra.Supabase />` points its `<ExtensionDefinitions>`.
const SUPABASE_SRC = path.join(import.meta.dirname, "..", "..", "src");
// Registering the implementations makes the specs of `@webiny/project-extensions-aws` render the
// components of `@webiny/project-aws`, as `ProjectAws` does.
import "@webiny/project-aws/extensions/registerExtensionImplementations.js";

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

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
    return (await renderExtensions({ Extensions, sdkParams })) as Record<string, any>;
};

// The definitions the project SDK knows in an AWS project: what `ProjectAws` registers.
const AWS_DEFINITION_TYPES = [...projectAwsDefinitions, ...awsExtensionDefinitions].map(
    def => def.type
);

// The `<ExtensionDefinitions src>` files this helper can load, by the path a config renders.
const DEFINITION_FILES: Record<string, Array<{ type: string }>> = {
    [path.join(SUPABASE_SRC, "definitions.js")]: supabaseDefinitions
};

const asArray = (value: unknown) => (Array.isArray(value) ? value : value ? [value] : []);

/*
 * The rendered properties as the project config model the Pulumi apps read. Like the real reader,
 * it knows only the AWS definitions plus those the config registers with `<ExtensionDefinitions>`,
 * drops every other type, and throws when one of those is read back. So a component whose
 * definition is no longer registered fails the tests, as it failed the Phase 8 deploy.
 */
export const toProjectConfig = (config: Record<string, any>) => {
    const known = new Set(AWS_DEFINITION_TYPES);
    for (const { src } of asArray(config[ExtensionDefinitions.def.type])) {
        const definitions = DEFINITION_FILES[src];
        if (!definitions) {
            throw new Error(`The test helper can't load the extension definitions in "${src}".`);
        }
        definitions.forEach(def => known.add(def.type));
    }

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
        hydrated[type] = asArray(value).map(params => ({ params }));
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
