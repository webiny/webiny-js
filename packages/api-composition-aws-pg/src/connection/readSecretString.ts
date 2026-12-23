import { GetSecretValueCommand } from "@webiny/aws-sdk/client-secrets-manager/index.js";
import { SecretsManagerClient } from "@webiny/aws-sdk/client-secrets-manager/index.js";

export interface ReadSecretStringParams {
    secretArn: string;
    // The current version when omitted.
    versionId?: string;
}

const MAX_ATTEMPTS = 5;

// 1 s, 2 s, 3 s, 4 s.
const retryDelayMs = (attempt: number) => 1_000 * attempt;

let client: SecretsManagerClient | undefined;

// One per process: a cold start reads several secrets, and they share its connection.
const getClient = (): SecretsManagerClient => {
    client ??= new SecretsManagerClient({});
    return client;
};

export const readSecretString = async (
    params: ReadSecretStringParams
): Promise<string | undefined> => {
    const input: { SecretId: string; VersionId?: string } = { SecretId: params.secretArn };
    if (params.versionId) {
        input.VersionId = params.versionId;
    }

    for (let attempt = 1; ; attempt++) {
        try {
            const result = await getClient().send(new GetSecretValueCommand(input));
            return result.SecretString;
        } catch (error) {
            // Right after a deploy, the function role's new permission to read the secret may not
            // have reached every endpoint yet (IAM is eventually consistent).
            const denied = (error as { name?: string }).name === "AccessDeniedException";
            if (!denied || attempt >= MAX_ATTEMPTS) {
                throw error;
            }
            await new Promise(resolve => setTimeout(resolve, retryDelayMs(attempt)));
        }
    }
};
