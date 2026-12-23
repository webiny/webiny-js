import { describe, it, expect, beforeEach, afterEach } from "vitest";
import path from "path";
import fs from "fs-extra";
import os from "os";
import { SetupStandaloneWebinyProject } from "~/features/CreateWebinyProject/projects/standalone/SetupStandaloneWebinyProject.js";
import {
    SUPABASE_ENV_VARS,
    SUPABASE_ROLES_SQL,
    supabaseNextSteps
} from "~/features/CreateWebinyProject/projects/supabaseNextSteps.js";
import {
    PLANETSCALE_ENV_VARS,
    PLANETSCALE_MAX_DB_CONNECTIONS_COMMAND,
    PLANETSCALE_ROLES_SQL,
    planetScaleNextSteps
} from "~/features/CreateWebinyProject/projects/planetScaleNextSteps.js";
import { SECRET_ENV_VARS } from "~/features/CreateWebinyProject/projects/standalone/secretEnvVars.js";
import type { CliParams } from "~/types.js";

const createCliParams = (projectName: string, templateOptions: object): CliParams => ({
    projectName,
    force: false,
    template: "aws",
    templateOptions: JSON.stringify(templateOptions),
    assignToYarnrc: null,
    tag: "latest",
    interactive: false,
    log: "create-webiny-project-logs.txt",
    debug: false,
    cleanup: true,
    hostingType: "standalone"
});

describe("SetupStandaloneWebinyProject with Postgres (Supabase)", () => {
    let projectRoot: string;

    const readConfig = () => fs.readFileSync(path.join(projectRoot, "webiny.config.tsx"), "utf-8");
    const readDependencies = (): Record<string, string> =>
        fs.readJsonSync(path.join(projectRoot, "package.json")).dependencies;

    beforeEach(() => {
        projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), "webiny-cwp-standalone-"));
        // The base template's package.json, which every hosting-type setup adds to.
        fs.writeJsonSync(path.join(projectRoot, "package.json"), {
            name: "my-project",
            dependencies: { webiny: "latest" }
        });
    });

    afterEach(() => {
        fs.removeSync(projectRoot);
    });

    it("writes a config that renders <Infra.Core.Supabase /> from the SUPABASE_* variables", async () => {
        const setup = new SetupStandaloneWebinyProject();
        const args = await setup.execute(createCliParams(projectRoot, { storageOps: "supabase" }));

        expect(args.storageOps).toBe("supabase");

        const config = readConfig();
        expect(config).toContain("<Infra.Core.Supabase");
        // The same variables as the AWS template, which the next steps name.
        for (const [name] of SUPABASE_ENV_VARS) {
            expect(config).toContain(`process.env.${name}`);
        }
        expect(config).toContain(SUPABASE_ROLES_SQL);
        // `<Infra.Core.Supabase />` is the database, and brings the CMS storage and the folder
        // catalog.
        for (const other of ["Infra.Core.Postgres", "Infra.Core.Pglite", "Infra.Core.Sqlite"]) {
            expect(config).not.toContain(other);
        }
        expect(config).not.toContain("<HeadlessCmsPg");
        expect(config).not.toContain("<AcoPg");
        // A standalone project's own parts.
        expect(config).toContain("<SelfHostedAuth />");
        expect(config).toContain("<SelfHostedAuthSql />");
        expect(config).toContain("<Infra.FileStorage.Disk");
        expect(config).not.toContain("Cognito");

        const dependencies = readDependencies();
        expect(dependencies["@webiny/project-standalone"]).toBe("latest");
        // The CMS storage and the folder catalog come with the database, through `webiny`.
        expect(dependencies["@webiny/api-headless-cms-pg"]).toBeUndefined();
        expect(dependencies["@webiny/api-aco-pg"]).toBeUndefined();
        // No Docker setup: the database isn't one compose can start.
        expect(fs.existsSync(path.join(projectRoot, "compose.yml"))).toBe(false);
        expect(fs.existsSync(path.join(projectRoot, "Dockerfile"))).toBe(false);
    });

    it("lists the SUPABASE_* variables in .env.example", async () => {
        const setup = new SetupStandaloneWebinyProject();
        const cliParams = createCliParams(projectRoot, { storageOps: "supabase" });
        await setup.execute(cliParams);

        const envExamplePath = path.join(projectRoot, ".env.example");
        const envExample = fs.readFileSync(envExamplePath, "utf-8");
        for (const [name] of SUPABASE_ENV_VARS) {
            expect(envExample).toContain(`# ${name}=`);
        }
    });

    it("tells a standalone Supabase project to set up its database before it starts", () => {
        const steps = supabaseNextSteps("my-project", "standalone").join("\n");

        expect(steps).toContain("Before you start the project, set up your Supabase database:");
        expect(steps).toContain(SUPABASE_ROLES_SQL);
        for (const [name] of SUPABASE_ENV_VARS) {
            expect(steps).toContain(name);
        }
        expect(steps).toContain("cd my-project && yarn dev");
        expect(steps).not.toContain("deploy");
    });
});

describe("SetupStandaloneWebinyProject with Postgres (PlanetScale)", () => {
    let projectRoot: string;

    const readConfig = () => fs.readFileSync(path.join(projectRoot, "webiny.config.tsx"), "utf-8");
    const readDependencies = (): Record<string, string> =>
        fs.readJsonSync(path.join(projectRoot, "package.json")).dependencies;

    beforeEach(() => {
        projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), "webiny-cwp-standalone-"));
        // The base template's package.json, which every hosting-type setup adds to.
        fs.writeJsonSync(path.join(projectRoot, "package.json"), {
            name: "my-project",
            dependencies: { webiny: "latest" }
        });
    });

    afterEach(() => {
        fs.removeSync(projectRoot);
    });

    it("writes a config that renders <Infra.Core.PlanetScale /> from the PLANETSCALE_* variables", async () => {
        const setup = new SetupStandaloneWebinyProject();
        const args = await setup.execute(
            createCliParams(projectRoot, { storageOps: "planetscale" })
        );

        expect(args.storageOps).toBe("planetscale");

        const config = readConfig();
        expect(config).toContain("<Infra.Core.PlanetScale");
        // The same variables as the AWS template, which the next steps name.
        for (const [name] of PLANETSCALE_ENV_VARS) {
            expect(config).toContain(`process.env.${name}`);
        }
        expect(config).toContain(PLANETSCALE_ROLES_SQL);
        expect(config).toContain("max_db_connections");
        // `<Infra.Core.PlanetScale />` is the database, and brings the CMS storage and the folder
        // catalog.
        for (const other of [
            "Infra.Core.Postgres",
            "Infra.Core.Pglite",
            "Infra.Core.Sqlite",
            "Infra.Core.Supabase"
        ]) {
            expect(config).not.toContain(other);
        }
        expect(config).not.toContain("<HeadlessCmsPg");
        expect(config).not.toContain("<AcoPg");
        // A standalone project's own parts.
        expect(config).toContain("<SelfHostedAuth />");
        expect(config).toContain("<SelfHostedAuthSql />");
        expect(config).toContain("<Infra.FileStorage.Disk");
        expect(config).not.toContain("Cognito");

        const dependencies = readDependencies();
        expect(dependencies["@webiny/project-standalone"]).toBe("latest");
        // The CMS storage and the folder catalog come with the database, through `webiny`.
        expect(dependencies["@webiny/api-headless-cms-pg"]).toBeUndefined();
        expect(dependencies["@webiny/api-aco-pg"]).toBeUndefined();
        // No Docker setup: the database isn't one compose can start.
        expect(fs.existsSync(path.join(projectRoot, "compose.yml"))).toBe(false);
        expect(fs.existsSync(path.join(projectRoot, "Dockerfile"))).toBe(false);
    });

    it("tells a standalone PlanetScale project to set up its database and PgBouncer's cap before it starts", () => {
        const steps = planetScaleNextSteps("my-project", "standalone").join("\n");

        expect(steps).toContain("Before you start the project, set up your PlanetScale database:");
        expect(steps).toContain(PLANETSCALE_ROLES_SQL);
        expect(steps).toContain(PLANETSCALE_MAX_DB_CONNECTIONS_COMMAND);
        for (const [name] of PLANETSCALE_ENV_VARS) {
            expect(steps).toContain(name);
        }
        expect(steps).toContain("cd my-project && yarn dev");
        expect(steps).not.toContain("deploy");
    });
});

describe("SetupStandaloneWebinyProject with Postgres", () => {
    let projectRoot: string;

    const readConfig = () => {
        const configPath = path.join(projectRoot, "webiny.config.tsx");
        return fs.readFileSync(configPath, "utf-8");
    };

    const projectFileExists = (fileName: string) => {
        const filePath = path.join(projectRoot, fileName);
        return fs.existsSync(filePath);
    };

    beforeEach(() => {
        const tmpPrefix = path.join(os.tmpdir(), "webiny-cwp-standalone-");
        projectRoot = fs.mkdtempSync(tmpPrefix);
        const packageJsonPath = path.join(projectRoot, "package.json");
        fs.writeJsonSync(packageJsonPath, {
            name: "my-project",
            dependencies: { webiny: "latest" }
        });
    });

    afterEach(() => {
        fs.removeSync(projectRoot);
    });

    it("runs PGlite under webiny watch and a Postgres server everywhere else", async () => {
        const setup = new SetupStandaloneWebinyProject();
        const cliParams = createCliParams(projectRoot, { storageOps: "postgres" });
        const args = await setup.execute(cliParams);

        expect(args.storageOps).toBe("postgres");

        const config = readConfig();
        expect(config).toMatch(/<Infra\.IsLocalDev>\s*<Infra\.Core\.Pglite /);
        expect(config).toMatch(/<Infra\.IsNotLocalDev>\s*<Infra\.Core\.Postgres/);
        expect(config).not.toContain("@webiny/api-headless-cms-pg");
        expect(config).not.toContain("@webiny/api-aco-pg");

        // The deployed half is a Postgres server, so the project gets the Docker setup.
        expect(projectFileExists("compose.yml")).toBe(true);
        expect(projectFileExists("Dockerfile")).toBe(true);
    });
});

describe("standalone .env.example templates", () => {
    const templatesPath = path.join(import.meta.dirname, "../../_templates/standalone");

    for (const storage of ["sqlite", "postgres", "supabase"]) {
        it(`lists every required secret for ${storage}`, () => {
            const envExamplePath = path.join(templatesPath, storage, ".env.example");
            const envExample = fs.readFileSync(envExamplePath, "utf-8");
            for (const name of SECRET_ENV_VARS) {
                expect(envExample).toContain(`# ${name}=`);
            }
        });
    }
});
