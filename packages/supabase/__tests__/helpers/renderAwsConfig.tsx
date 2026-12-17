import React from "react";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";
import type { IProjectModel } from "@webiny/project/abstractions/models/index.js";
import { PathModel } from "@webiny/project/models/PathModel.js";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import path from "path";
import type { z } from "zod";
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

interface Definition {
    type: string;
    paramsSchema?: unknown;
}

// The definitions the project SDK knows in an AWS project: what `ProjectAws` registers.
const AWS_DEFINITIONS: Definition[] = [...projectAwsDefinitions, ...awsExtensionDefinitions];

// The `<ExtensionDefinitions src>` files this helper can load, by the path a config renders.
const DEFINITION_FILES: Record<string, Definition[]> = {
    [path.join(SUPABASE_SRC, "definitions.js")]: supabaseDefinitions
};

/*
 * Checks one entry against its definition's params schema, as the real reader does
 * (`ExtensionInstanceModel.validateParams`), with the same message. Schemas that need the reader's
 * context (a function) are left to it.
 */
const validateParams = (definition: Definition, params: unknown) => {
    const schema = definition.paramsSchema as z.ZodTypeAny | undefined;
    if (!schema || typeof schema !== "object") {
        return;
    }
    const result = schema.safeParse(params);
    if (!result.success) {
        const messages = result.error.issues
            .map(issue => {
                const field = issue.path.length > 0 ? `[${issue.path.join(".")}] ` : "";
                return `${field}${issue.message}`;
            })
            .join("; ");
        throw new Error(`Validation failed for extension of type ${definition.type}: ${messages}`);
    }
};

const asArray = (value: unknown) => (Array.isArray(value) ? value : value ? [value] : []);

/*
 * The rendered properties as the project config model the Pulumi apps read. Like the real reader,
 * it knows only the AWS definitions plus those the config registers with `<ExtensionDefinitions>`,
 * drops every other type, and throws when one of those is read back. So a component whose
 * definition is no longer registered fails the tests, as it failed the Phase 8 deploy. It also checks
 * each entry against its definition's params schema, as the real reader does before a deploy.
 */
export const toProjectConfig = (config: Record<string, any>) => {
    const known = new Map(AWS_DEFINITIONS.map(def => [def.type, def]));
    for (const { src } of asArray(config[ExtensionDefinitions.def.type])) {
        const definitions = DEFINITION_FILES[src];
        if (!definitions) {
            throw new Error(`The test helper can't load the extension definitions in "${src}".`);
        }
        definitions.forEach(def => known.set(def.type, def));
    }

    const hydrated: Record<string, unknown> = {};
    const undefinedTypes: string[] = [];
    for (const [type, value] of Object.entries(config)) {
        if (type === ExtensionDefinitions.def.type) {
            continue;
        }
        const definition = known.get(type);
        if (!definition) {
            undefinedTypes.push(type);
            continue;
        }
        const entries = asArray(value);
        entries.forEach(params => validateParams(definition, params));
        hydrated[type] = entries.map(params => ({ params }));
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
