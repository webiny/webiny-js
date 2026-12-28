import { getAwsProjectSdk } from "~/pulumi/getAwsProjectSdk.js";
import { DefaultStorage } from "./DefaultStorage.js";

/**
 * Whether the project's default storage is a Postgres one, which puts the API (and its data) on
 * Postgres: `<Infra.Core.AuroraPostgres />`, an external database, or a tenant storage marked with
 * `default`.
 */
export const projectUsesPostgres = async (): Promise<boolean> => {
    const sdk = await getAwsProjectSdk();
    const projectConfig = await sdk.getProjectConfig();
    return DefaultStorage.isPostgresIn(projectConfig);
};
