import { afterEach, describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { BuildParamsFeature } from "@webiny/api-core/features/buildParams/feature.js";
import { TenantStorageBackend } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";

const secrets = vi.hoisted(() => ({ send: vi.fn(), clients: 0 }));

vi.mock("@webiny/aws-sdk/client-secrets-manager/index.js", () => {
    class SecretsManagerClient {
        send = secrets.send;
        constructor() {
            secrets.clients++;
        }
    }
    class GetSecretValueCommand {
        constructor(public input: { SecretId: string; VersionId?: string }) {}
    }
    return { SecretsManagerClient, GetSecretValueCommand };
});

const { createAwsPgTenantStorages, readPgPassword } = await import("~/index.js");

const SECRET_ARN = "arn:aws:secretsmanager:eu-central-1:000000000000:secret:tenant-storages";

const DEPLOYED_ENV = {
    WEBINY_TENANT_STORAGES_SECRET_ARN: SECRET_ARN,
    WEBINY_TENANT_STORAGES_SECRET_VERSION: "version-2"
};

const listOf = (ids: string[]) => {
    const storages = ids.map(id => ({
        id,
        label: `Storage ${id}`,
        type: "postgres",
        connection: {
            WEBINY_PG_HOST: `${id}.example.com`,
            WEBINY_PG_USER: "webiny",
            WEBINY_PG_DATABASE: "webiny"
        }
    }));
    return JSON.stringify(storages);
};

const accessDenied = () =>
    Object.assign(new Error("not authorized"), { name: "AccessDeniedException" });

const register = async (env: Record<string, string>) => {
    const root = new Container();
    BuildParamsFeature.register(root);
    await createAwsPgTenantStorages({ env }).register(root);
    return root.resolveAll(TenantStorageBackend).map(backend => backend.id);
};

describe("createAwsPgTenantStorages with the deploy's secret", () => {
    afterEach(() => {
        secrets.send.mockReset();
        vi.useRealTimers();
    });

    it("registers the storages in the version of the secret the function was deployed with", async () => {
        secrets.send.mockResolvedValue({ SecretString: listOf(["ps-1", "ps-2", "pg-eu"]) });

        await expect(register(DEPLOYED_ENV)).resolves.toEqual(["ps-1", "ps-2", "pg-eu"]);
        expect(secrets.send).toHaveBeenCalledTimes(1);
        expect(secrets.send.mock.calls[0][0].input).toEqual({
            SecretId: SECRET_ARN,
            VersionId: "version-2"
        });
    });

    it("reads which storage is the default one from the secret", async () => {
        const list = JSON.parse(listOf(["ps-1", "ps-2"]));
        list[1].default = true;
        secrets.send.mockResolvedValue({ SecretString: JSON.stringify(list) });

        const root = new Container();
        BuildParamsFeature.register(root);
        await createAwsPgTenantStorages({ env: DEPLOYED_ENV }).register(root);

        const backends = root.resolveAll(TenantStorageBackend);
        expect(backends.map(backend => [backend.id, backend.isDefault])).toEqual([
            ["ps-1", false],
            ["ps-2", true]
        ]);
    });

    it("reads the list and the storages' passwords with one client", async () => {
        secrets.send.mockResolvedValueOnce({ SecretString: listOf(["ps-1"]) });
        secrets.send.mockResolvedValue({ SecretString: JSON.stringify({ password: "secret" }) });

        await register(DEPLOYED_ENV);
        await readPgPassword({ WEBINY_PG_SECRET_ARN: "arn:secret:default" });
        await readPgPassword({ WEBINY_PG_SECRET_ARN: "arn:secret:ps-1" });

        expect(secrets.send).toHaveBeenCalledTimes(3);
        expect(secrets.clients).toBe(1);
    });

    it("uses an inline list instead of the secret", async () => {
        const env = { ...DEPLOYED_ENV, WEBINY_TENANT_STORAGES: listOf(["inline"]) };

        await expect(register(env)).resolves.toEqual(["inline"]);
        expect(secrets.send).not.toHaveBeenCalled();
    });

    it("reads again when the role's new permission hasn't arrived yet", async () => {
        vi.useFakeTimers();
        secrets.send
            .mockRejectedValueOnce(accessDenied())
            .mockRejectedValueOnce(accessDenied())
            .mockResolvedValue({ SecretString: listOf(["after-deploy"]) });

        const registered = register(DEPLOYED_ENV);
        await vi.advanceTimersByTimeAsync(3_000);

        await expect(registered).resolves.toEqual(["after-deploy"]);
        expect(secrets.send).toHaveBeenCalledTimes(3);
    });

    it("rejects when the secret can't be read, and tries once for any other error", async () => {
        secrets.send.mockRejectedValue(new Error("Secrets Manager is down"));

        await expect(register(DEPLOYED_ENV)).rejects.toThrow("Secrets Manager is down");
        expect(secrets.send).toHaveBeenCalledTimes(1);
    });

    it.each([
        ["no value", undefined, /tenant storages' secret .*:tenant-storages is empty/],
        ["a value that isn't JSON", "{", /WEBINY_TENANT_STORAGES isn't valid JSON/],
        ["a value that isn't a list", "{}", /must be a JSON list of storages/],
        ["an entry with no connection", '[{"id":"a"}]', /WEBINY_TENANT_STORAGES\[0\] must have/]
    ])("rejects %s", async (_, SecretString, message) => {
        secrets.send.mockResolvedValue({ SecretString });

        await expect(register(DEPLOYED_ENV)).rejects.toThrow(message);
    });
});
