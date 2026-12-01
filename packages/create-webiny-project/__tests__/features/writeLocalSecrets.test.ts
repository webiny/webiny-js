import { describe, it, expect, beforeEach, afterEach } from "vitest";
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
        return Object.fromEntries(entries.map(match => [match[1], match[2]]));
    };

    beforeEach(() => {
        projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cwp-secrets-"));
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
        expect(new Set(SECRETS.map(name => env[name])).size).toBe(SECRETS.length);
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
