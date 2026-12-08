import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import type { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import type { UiService } from "@webiny/project/abstractions/services/UiService.js";
import type { LoggerService } from "@webiny/project/abstractions/services/LoggerService.js";
import type { ApiGqlClient } from "@webiny/project-extensions-aws/abstractions/ApiGqlClient.js";
import { AutoInstall } from "@webiny/project-extensions-aws/extensions/index.js";
import { EnvVar } from "@webiny/project/extensions/index.js";
import { AutoInstallAfterApiDeployImpl } from "~/extensions/ProjectAws/AutoInstall/AutoInstallAfterApiDeploy.js";
import { buildInstallationInput } from "~/extensions/ProjectAws/AutoInstall/AutoInstallAfterApiDeploy.js";

type ExtensionParams = Record<string, unknown>;

const ADMIN_USER = {
    firstName: "Ada",
    lastName: "Lovelace",
    email: "ada@example.com",
    password: "12345678"
};

const COGNITO_INSTALLER: [unknown, ExtensionParams] = [
    EnvVar,
    { varName: "REACT_APP_AUTH_INSTALLER_APP_NAME", value: "Cognito" }
];
/* What an Okta / Auth0 project sets: an IdP type, and no installer name. */
const OKTA_IDP_TYPE: [unknown, ExtensionParams] = [
    EnvVar,
    { varName: "REACT_APP_IDP_TYPE", value: "okta" }
];

/* A project config holding the given extensions' params, keyed by extension component. */
const projectConfigWith = (extensions: Array<[unknown, ExtensionParams]>): IProjectConfigModel =>
    ({
        extensionsByType: (type: unknown) =>
            extensions.filter(([ext]) => ext === type).map(([, params]) => ({ params }))
    }) as unknown as IProjectConfigModel;

interface FakeApiOptions {
    isInstalled?: boolean;
}

const createHook = (
    extensions: Array<[unknown, ExtensionParams]>,
    { isInstalled = false }: FakeApiOptions = {}
) => {
    const queries: string[] = [];
    const mutations: Array<{ mutation: string; variables?: Record<string, any> }> = [];
    const messages: string[] = [];

    const apiGqlClient: ApiGqlClient.Interface = {
        query: async ({ query }) => {
            queries.push(query);
            return { data: { system: { isSystemInstalled: { data: isInstalled } } } };
        },
        mutation: async params => {
            mutations.push(params);
            return { data: { system: { installSystem: { data: true } } } };
        }
    };

    const record = (message: string) => {
        messages.push(message);
    };
    const ui = {
        info: record,
        success: record,
        warning: record,
        error: record
    } as unknown as UiService.Interface;

    const getProjectConfig = {
        execute: async () => projectConfigWith(extensions)
    } as unknown as GetProjectConfigService.Interface;

    const logger = { error: () => {} } as unknown as LoggerService.Interface;

    const hook = new AutoInstallAfterApiDeployImpl(apiGqlClient, ui, getProjectConfig, logger);

    return { hook, queries, mutations, messages };
};

const deployParams = { env: "dev" } as any;

/* GracefulError keeps the short reason as its cause and the "what to change" text as its message. */
const failure = (run: () => unknown) => {
    try {
        run();
    } catch (error) {
        const graceful = error as Error & { cause?: Error };
        return { reason: graceful.cause?.message, message: graceful.message };
    }
    throw new Error("Expected it to throw, and it did not.");
};

describe("buildInstallationInput", () => {
    it("creates the admin user through the IdP's installer when both are given", () => {
        expect(buildInstallationInput("Cognito", ADMIN_USER)).toEqual([
            { app: "Cognito", data: ADMIN_USER }
        ]);
    });

    it("installs without a user when the IdP has no installer and no adminUser is given", () => {
        expect(buildInstallationInput(undefined, undefined)).toEqual([]);
    });

    it("refuses an installer IdP without adminUser, naming the IdP", () => {
        const error = failure(() => buildInstallationInput("Cognito", undefined));

        expect(error.reason).toBe('Cannot auto-install without an admin user for "Cognito".');
        expect(error.message).toContain("Cognito");
        expect(error.message).toMatch(/Add .*adminUser/);
    });

    it("refuses adminUser for an IdP that creates users on first login", () => {
        const error = failure(() => buildInstallationInput(undefined, ADMIN_USER));

        expect(error.reason).toBe(
            "Cannot auto-install with an admin user for this identity provider."
        );
        expect(error.message).toContain("created on first login");
        expect(error.message).toMatch(/Remove .*adminUser/);
    });
});

describe("AutoInstallAfterApiDeploy", () => {
    it("installs an Okta-style project with no user", async () => {
        const { hook, mutations, messages } = createHook([[AutoInstall, {}], OKTA_IDP_TYPE]);

        await hook.execute(deployParams);

        expect(mutations).toHaveLength(1);
        expect(mutations[0].variables).toEqual({ installationInput: [] });
        expect(messages.join("\n")).not.toContain("Admin credentials");
        expect(messages).toContain(
            "Users are created on first login through your identity provider."
        );
    });

    it("installs a Cognito project with its admin user, and prints the credentials", async () => {
        const { hook, mutations, messages } = createHook([
            [AutoInstall, { adminUser: ADMIN_USER }],
            COGNITO_INSTALLER
        ]);

        await hook.execute(deployParams);

        expect(mutations).toHaveLength(1);
        expect(mutations[0].variables).toEqual({
            installationInput: [{ app: "Cognito", data: ADMIN_USER }]
        });
        expect(messages).toContain("Admin credentials:");
        expect(messages).toContain(` Email: ${ADMIN_USER.email}`);
    });

    it("fails a Cognito project without adminUser before calling the API", async () => {
        const { hook, queries, mutations } = createHook([[AutoInstall, {}], COGNITO_INSTALLER]);

        await expect(hook.execute(deployParams)).rejects.toThrow(/adminUser/);

        expect(queries).toHaveLength(0);
        expect(mutations).toHaveLength(0);
    });

    it("fails an Okta-style project with adminUser before calling the API", async () => {
        const { hook, queries, mutations } = createHook([
            [AutoInstall, { adminUser: ADMIN_USER }],
            OKTA_IDP_TYPE
        ]);

        await expect(hook.execute(deployParams)).rejects.toThrow(/adminUser/);

        expect(queries).toHaveLength(0);
        expect(mutations).toHaveLength(0);
    });

    it("skips preview deploys", async () => {
        const { hook, queries, mutations } = createHook([
            [AutoInstall, { adminUser: ADMIN_USER }],
            COGNITO_INSTALLER
        ]);

        await hook.execute({ ...deployParams, preview: true });

        expect(queries).toHaveLength(0);
        expect(mutations).toHaveLength(0);
    });

    it("skips a system that is already installed", async () => {
        const { hook, queries, mutations } = createHook(
            [[AutoInstall, { adminUser: ADMIN_USER }], COGNITO_INSTALLER],
            { isInstalled: true }
        );

        await hook.execute(deployParams);

        expect(queries).toHaveLength(1);
        expect(mutations).toHaveLength(0);
    });

    it("does nothing without <Project.AutoInstall />", async () => {
        const { hook, queries, mutations } = createHook([COGNITO_INSTALLER]);

        await hook.execute(deployParams);

        expect(queries).toHaveLength(0);
        expect(mutations).toHaveLength(0);
    });
});
