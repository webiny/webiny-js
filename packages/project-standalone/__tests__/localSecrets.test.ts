import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { LOCAL_SECRET_ENV_VARS } from "~/serve/localSecrets.js";
import { writeMissingLocalSecrets } from "~/serve/localSecrets.js";

describe("writeMissingLocalSecrets", () => {
    let projectRoot: string;
    let envFilePath: string;

    const readEnvFile = (): Record<string, string> => {
        const lines = fs.readFileSync(envFilePath, "utf8").split("\n");
        const entries = lines.map(line => line.match(/^([A-Z_]+)=(.*)$/)).filter(match => !!match);
        return Object.fromEntries(entries.map(match => [match[1], match[2]]));
    };

    beforeEach(() => {
        projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), "standalone-secrets-"));
        envFilePath = path.join(projectRoot, ".env");
    });

    afterEach(() => {
        fs.rmSync(projectRoot, { recursive: true, force: true });
    });

    it("writes every secret into a cloned project that has no .env", () => {
        const env: NodeJS.ProcessEnv = {};

        const written = writeMissingLocalSecrets(projectRoot, env);

        expect(written).toEqual(LOCAL_SECRET_ENV_VARS);
        const file = readEnvFile();
        for (const name of LOCAL_SECRET_ENV_VARS) {
            expect(file[name]).toMatch(/^[A-Za-z0-9_-]{43}$/);
            expect(env[name]).toBe(file[name]);
        }
        expect(fs.statSync(envFilePath).mode & 0o777).toBe(0o600);
    });

    it("never replaces a secret .env or the environment already sets", () => {
        fs.writeFileSync(envFilePath, "WEBINY_DB=postgres\nWEBINY_HASHING_PEPPER=mine\n");
        const env: NodeJS.ProcessEnv = {
            WEBINY_HASHING_PEPPER: "mine",
            WEBINY_ENCRYPTION_PASSPHRASE: "from-shell"
        };

        const written = writeMissingLocalSecrets(projectRoot, env);

        expect(written).toEqual(["WEBINY_UPLOAD_SECRET", "WEBINY_SELF_HOSTED_AUTH_SECRET"]);
        const file = readEnvFile();
        expect(file.WEBINY_DB).toBe("postgres");
        expect(file.WEBINY_HASHING_PEPPER).toBe("mine");
        expect(file.WEBINY_ENCRYPTION_PASSPHRASE).toBeUndefined();
        expect(env.WEBINY_ENCRYPTION_PASSPHRASE).toBe("from-shell");
    });

    it("leaves .env untouched when every secret is set", () => {
        writeMissingLocalSecrets(projectRoot, {});
        const before = fs.readFileSync(envFilePath, "utf8");

        const written = writeMissingLocalSecrets(projectRoot, {});

        expect(written).toEqual([]);
        expect(fs.readFileSync(envFilePath, "utf8")).toBe(before);
    });

    it("lists the same secrets create-webiny-project writes", () => {
        const cwpListPath = path.join(
            import.meta.dirname,
            "../../create-webiny-project/src/features/CreateWebinyProject/projects/standalone/secretEnvVars.ts"
        );
        const cwpList = fs.readFileSync(cwpListPath, "utf8");
        const names = [...cwpList.matchAll(/"(WEBINY_[A-Z_]+)"/g)].map(match => match[1]);

        expect(names).toEqual(LOCAL_SECRET_ENV_VARS);
    });
});
