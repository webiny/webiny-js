import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { LocalSecretsFile } from "~/features/Watch/LocalSecretsFile.js";
import { LOCAL_SECRET_ENV_VARS } from "~/features/Watch/localSecretEnvVars.js";

const ASSIGNMENT = /^([A-Z_]+)=(.*)$/;

describe("LocalSecretsFile", () => {
    let projectRoot: string;
    let envFilePath: string;

    const readEnvFile = (): Record<string, string> => {
        const lines = fs.readFileSync(envFilePath, "utf8").split("\n");
        const entries = lines.map(line => line.match(ASSIGNMENT)).filter(match => !!match);
        const pairs = entries.map(match => [match[1], match[2]]);
        return Object.fromEntries(pairs);
    };

    beforeEach(() => {
        const prefix = path.join(os.tmpdir(), "standalone-secrets-");
        projectRoot = fs.mkdtempSync(prefix);
        envFilePath = path.join(projectRoot, ".env");
    });

    afterEach(() => {
        fs.rmSync(projectRoot, { recursive: true, force: true });
    });

    it("writes every secret into a cloned project that has no .env", () => {
        const env: NodeJS.ProcessEnv = {};

        const written = new LocalSecretsFile(projectRoot, env).writeMissing();

        expect(written).toEqual(LOCAL_SECRET_ENV_VARS);
        const file = readEnvFile();
        for (const name of LOCAL_SECRET_ENV_VARS) {
            expect(file[name]).toMatch(/^[A-Za-z0-9_-]{43}$/);
            expect(env[name]).toBe(file[name]);
        }
        const mode = fs.statSync(envFilePath).mode & 0o777;
        expect(mode).toBe(0o600);
    });

    it("never replaces a secret that is set, and keeps the developer's lines", () => {
        const original = "WEBINY_DB=postgres\nWEBINY_HASHING_PEPPER=mine";
        fs.writeFileSync(envFilePath, original);
        const env: NodeJS.ProcessEnv = {
            WEBINY_HASHING_PEPPER: "mine",
            WEBINY_ENCRYPTION_PASSPHRASE: "from-shell"
        };

        const written = new LocalSecretsFile(projectRoot, env).writeMissing();

        expect(written).toEqual(["WEBINY_UPLOAD_SECRET", "WEBINY_SELF_HOSTED_AUTH_SECRET"]);
        const content = fs.readFileSync(envFilePath, "utf8");
        expect(content.startsWith(`${original}\n\n# Secrets`)).toBe(true);
        expect(readEnvFile().WEBINY_ENCRYPTION_PASSPHRASE).toBeUndefined();
        expect(env.WEBINY_ENCRYPTION_PASSPHRASE).toBe("from-shell");
    });

    it("fills in a secret whose line in .env has no value", () => {
        fs.writeFileSync(envFilePath, "WEBINY_UPLOAD_SECRET=\n");
        const env: NodeJS.ProcessEnv = { WEBINY_UPLOAD_SECRET: "" };

        const written = new LocalSecretsFile(projectRoot, env).writeMissing();

        expect(written).toContain("WEBINY_UPLOAD_SECRET");
        expect(env.WEBINY_UPLOAD_SECRET).toMatch(/^[A-Za-z0-9_-]{43}$/);
        // dotenv takes the later of two duplicate lines.
        expect(readEnvFile().WEBINY_UPLOAD_SECRET).toBe(env.WEBINY_UPLOAD_SECRET);
    });

    it("leaves .env untouched when every secret is set", () => {
        const env: NodeJS.ProcessEnv = {};
        new LocalSecretsFile(projectRoot, env).writeMissing();
        const before = fs.readFileSync(envFilePath, "utf8");

        const written = new LocalSecretsFile(projectRoot, env).writeMissing();

        expect(written).toEqual([]);
        expect(fs.readFileSync(envFilePath, "utf8")).toBe(before);
    });

    it("lists the same secrets create-webiny-project writes", () => {
        const cwpListPath = path.join(
            import.meta.dirname,
            "../../create-webiny-project/src/features/CreateWebinyProject/projects/standalone/secretEnvVars.ts"
        );
        const cwpList = fs.readFileSync(cwpListPath, "utf8");
        const matches = [...cwpList.matchAll(/"(WEBINY_[A-Z_]+)"/g)];
        const names = matches.map(match => match[1]);

        expect(names).toEqual(LOCAL_SECRET_ENV_VARS);
    });
});
