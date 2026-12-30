import { GetSecretValueCommand } from "@webiny/aws-sdk/client-secrets-manager/index.js";
import { SecretsManagerClient } from "@webiny/aws-sdk/client-secrets-manager/index.js";

export class TenantStoragesSecretReader {
    private readonly client = new SecretsManagerClient();
    private readonly lists = new Map<string, Promise<string>>();

    // Every request of the session runs in a new worker, so the list is kept here, by version.
    read(secretArn: string, versionId: string | undefined): Promise<string> {
        const key = `${secretArn}#${versionId}`;
        const known = this.lists.get(key);
        if (known) {
            return known;
        }

        const list = this.fetch(secretArn, versionId).catch(error => {
            this.lists.delete(key);
            throw new Error(
                `Could not read the tenant storages' secret ${secretArn} with your AWS credentials: ${error.message}`,
                { cause: error }
            );
        });
        this.lists.set(key, list);
        return list;
    }

    private async fetch(secretArn: string, versionId: string | undefined): Promise<string> {
        const command = new GetSecretValueCommand({ SecretId: secretArn, VersionId: versionId });
        const { SecretString: list } = await this.client.send(command);
        if (!list) {
            throw new Error("The secret is empty.");
        }
        return list;
    }
}
