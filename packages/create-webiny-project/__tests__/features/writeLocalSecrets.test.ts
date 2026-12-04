import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import path from "path";
import fs from "fs-extra";
import os from "os";
import { writeLocalSecrets } from "~/features/CreateWebinyProject/projects/standalone/writeLocalSecrets.js";

const SECRETS = [
    "WEBINY_UPLOAD_SECRET",
    "WEBINY_SELF_HOSTED_AUTH_SECRET",
    "WEBINY_ENCRYPTION_PASSPHRASE",
    "WEBINY_HASHING_PEPPER"
];

describe("writeLocalSecrets", () => {
    let projectRoot: string;
    let envFilePath: string;

    const readEnv = (): Record<string, string> => {
        const lines = fs.readFileSync(envFilePath, "utf8").split("\n");
        const entries = lines.map(line => line.match(/^([A-Z_]+)=(.*)$/)).filter(match => !!match);
        const pairs = entries.map(match => [match[1], match[2]]);
        return Object.fromEntries(pairs);
    };

    beforeEach(() => {
        const prefix = path.join(os.tmpdir(), "cwp-secrets-");
        projectRoot = fs.mkdtempSync(prefix);
        envFilePath = path.join(projectRoot, ".env");
    });

    afterEach(() => {
        fs.removeSync(projectRoot);
    });

    it("writes a random value for every secret the API needs", () => {
        writeLocalSecrets(projectRoot);

        const env = readEnv();
        for (const name of SECRETS) {
            expect(env[name]).toMatch(/^[A-Za-z0-9_-]{43}$/);
        }
        const values = SECRETS.map(name => env[name]);
        expect(new Set(values).size).toBe(SECRETS.length);
    });

    it("gives each project its own values", () => {
        writeLocalSecrets(projectRoot);
        const first = readEnv();
        fs.removeSync(envFilePath);

        writeLocalSecrets(projectRoot);

        expect(readEnv().WEBINY_ENCRYPTION_PASSPHRASE).not.toBe(first.WEBINY_ENCRYPTION_PASSPHRASE);
    });

    it("keeps what .env already has and fills in only the missing secrets", () => {
        fs.writeFileSync(envFilePath, "WEBINY_DB=postgres\nWEBINY_HASHING_PEPPER=mine");

        writeLocalSecrets(projectRoot);

        const env = readEnv();
        expect(env.WEBINY_DB).toBe("postgres");
        expect(env.WEBINY_HASHING_PEPPER).toBe("mine");
        expect(env.WEBINY_UPLOAD_SECRET).toBeTruthy();
    });

    it("leaves .env untouched when every secret is set", () => {
        writeLocalSecrets(projectRoot);
        const before = fs.readFileSync(envFilePath, "utf8");

        writeLocalSecrets(projectRoot);

        expect(fs.readFileSync(envFilePath, "utf8")).toBe(before);
    });
});
