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

    it("writes a config that renders <Infra.Supabase /> from the SUPABASE_* variables", async () => {
        const setup = new SetupStandaloneWebinyProject();
        const args = await setup.execute(createCliParams(projectRoot, { storageOps: "supabase" }));

        expect(args.storageOps).toBe("supabase");

        const config = readConfig();
        expect(config).toContain("<Infra.Supabase");
        // The same variables as the AWS template, which the next steps name.
        for (const [name] of SUPABASE_ENV_VARS) {
            expect(config).toContain(`process.env.${name}`);
        }
        expect(config).toContain(SUPABASE_ROLES_SQL);
        // `<Infra.Supabase />` is the database, and brings the CMS storage and the folder catalog.
        for (const other of ["Infra.Postgres", "Infra.Pglite", "Infra.Sqlite"]) {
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

describe("SetupStandaloneWebinyProject with Postgres", () => {
    let projectRoot: string;

    const readConfig = () => fs.readFileSync(path.join(projectRoot, "webiny.config.tsx"), "utf-8");

    beforeEach(() => {
        projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), "webiny-cwp-standalone-"));
        fs.writeJsonSync(path.join(projectRoot, "package.json"), {
            name: "my-project",
            dependencies: { webiny: "latest" }
        });
    });

    afterEach(() => {
        fs.removeSync(projectRoot);
    });

    it("runs PGlite under webiny watch and a Postgres server everywhere else", async () => {
        const setup = new SetupStandaloneWebinyProject();
        const args = await setup.execute(createCliParams(projectRoot, { storageOps: "postgres" }));

        expect(args.storageOps).toBe("postgres");

        const config = readConfig();
        expect(config).toMatch(/<Infra\.IsLocalDev>\s*<Infra\.Pglite /);
        expect(config).toMatch(/<Infra\.IsNotLocalDev>\s*<Infra\.Postgres/);
        expect(config).not.toContain("@webiny/api-headless-cms-pg");
        expect(config).not.toContain("@webiny/api-aco-pg");

        // The deployed half is a Postgres server, so the project gets the Docker setup.
        expect(fs.existsSync(path.join(projectRoot, "compose.yml"))).toBe(true);
        expect(fs.existsSync(path.join(projectRoot, "Dockerfile"))).toBe(true);
    });

    it("gives a script that still passes pglite the Postgres project", async () => {
        const setup = new SetupStandaloneWebinyProject();
        const args = await setup.execute(createCliParams(projectRoot, { storageOps: "pglite" }));

        expect(args.storageOps).toBe("postgres");
        expect(readConfig()).toContain("<Infra.IsLocalDev>");
    });
});
