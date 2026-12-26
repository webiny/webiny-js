import { afterEach, describe, expect, it, vi } from "vitest";
import { DefaultWatchLocalFilesService } from "~/services/WatchLocalFilesService/WatchLocalFilesService.js";

const secrets = vi.hoisted(() => ({ send: vi.fn() }));

vi.mock("@webiny/aws-sdk/client-secrets-manager/index.js", () => {
    class SecretsManagerClient {
        send = secrets.send;
    }
    class GetSecretValueCommand {
        constructor(public input: { SecretId: string; VersionId?: string }) {}
    }
    return { SecretsManagerClient, GetSecretValueCommand };
});

const { LocalInvocationEnv } = await import("~/features/Watch/LocalInvocationEnv.js");
const { TenantStoragesSecretReader } =
    await import("~/features/Watch/TenantStoragesSecretReader.js");

const SECRET_ARN = "arn:aws:secretsmanager:eu-central-1:000000000000:secret:tenant-storages";
const LAMBDA_CA = "/var/task/supabase-ca.pem";
const LOCAL_CA = "/Users/dev/project/node_modules/some-db/infra/supabase-ca.pem";

const deployedEnv = (version = "version-1"): Record<string, string> => ({
    AWS_REGION: "eu-central-1",
    WEBINY_TENANT_STORAGES_SECRET_ARN: SECRET_ARN,
    WEBINY_TENANT_STORAGES_SECRET_VERSION: version
});

const storagesWithCa = (ca: string) => [
    { id: "sb-1", connection: { WEBINY_PG_HOST: "sb-1", WEBINY_PG_SSL_CA: ca } },
    { id: "sb-2", connection: { WEBINY_PG_HOST: "sb-2", WEBINY_PG_SSL_CA: ca } }
];

const createLocalInvocationEnv = () => {
    const localFiles = new DefaultWatchLocalFilesService();
    localFiles.set(LAMBDA_CA, LOCAL_CA);
    return new LocalInvocationEnv(localFiles, new TenantStoragesSecretReader());
};

describe("the tenant storages of a watched function", () => {
    afterEach(() => {
        secrets.send.mockReset();
    });

    it("are read from the deployed secret, each with the local CA file", async () => {
        const list = JSON.stringify(storagesWithCa(LAMBDA_CA));
        secrets.send.mockResolvedValue({ SecretString: list });

        const env = await createLocalInvocationEnv().fromDeployed(deployedEnv());

        expect(JSON.parse(env.WEBINY_TENANT_STORAGES)).toEqual(storagesWithCa(LOCAL_CA));
        expect(env.AWS_REGION).toBe("eu-central-1");
        expect(secrets.send.mock.calls[0][0].input).toEqual({
            SecretId: SECRET_ARN,
            VersionId: "version-1"
        });
    });

    it("are read once per version of the secret", async () => {
        secrets.send.mockResolvedValue({ SecretString: "[]" });
        const localEnv = createLocalInvocationEnv();

        await Promise.all([
            localEnv.fromDeployed(deployedEnv()),
            localEnv.fromDeployed(deployedEnv())
        ]);
        await localEnv.fromDeployed(deployedEnv());
        expect(secrets.send).toHaveBeenCalledTimes(1);

        await localEnv.fromDeployed(deployedEnv("version-2"));
        expect(secrets.send).toHaveBeenCalledTimes(2);
        expect(secrets.send.mock.calls[1][0].input.VersionId).toBe("version-2");
    });

    it("are read again by the next request after a failed read, which names the secret", async () => {
        secrets.send.mockRejectedValueOnce(new Error("not authorized"));
        secrets.send.mockResolvedValue({ SecretString: "[]" });
        const localEnv = createLocalInvocationEnv();

        await expect(localEnv.fromDeployed(deployedEnv())).rejects.toThrow(
            `Could not read the tenant storages' secret ${SECRET_ARN} with your AWS credentials: not authorized`
        );
        const env = await localEnv.fromDeployed(deployedEnv());
        expect(env.WEBINY_TENANT_STORAGES).toBe("[]");
    });

    it("refuse an empty secret", async () => {
        secrets.send.mockResolvedValue({});

        await expect(createLocalInvocationEnv().fromDeployed(deployedEnv())).rejects.toThrow(
            /The secret is empty/
        );
    });

    it("keep an inline list, and read nothing for it", async () => {
        const inline = JSON.stringify(storagesWithCa(LAMBDA_CA));

        const env = await createLocalInvocationEnv().fromDeployed({
            ...deployedEnv(),
            WEBINY_TENANT_STORAGES: inline
        });

        expect(JSON.parse(env.WEBINY_TENANT_STORAGES)).toEqual(storagesWithCa(LOCAL_CA));
        expect(secrets.send).not.toHaveBeenCalled();
    });

    it("are left out for a function deployed without any", async () => {
        const deployed = { AWS_REGION: "eu-central-1" };

        await expect(createLocalInvocationEnv().fromDeployed(deployed)).resolves.toEqual(deployed);
        expect(secrets.send).not.toHaveBeenCalled();
    });
});
