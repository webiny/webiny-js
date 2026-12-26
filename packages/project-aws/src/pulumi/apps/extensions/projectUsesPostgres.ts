import { getAwsProjectSdk } from "~/pulumi/getAwsProjectSdk.js";
import { PostgresDatabaseConfig } from "./PostgresDatabaseConfig.js";

/**
 * Whether the project has `<Infra.Core.AuroraPostgres />`, which puts the API (and its data) on
 * Postgres.
 */
export const projectUsesPostgres = async (): Promise<boolean> => {
    const sdk = await getAwsProjectSdk();
    const projectConfig = await sdk.getProjectConfig();
    return Boolean(PostgresDatabaseConfig.fromExtension(projectConfig));
};
