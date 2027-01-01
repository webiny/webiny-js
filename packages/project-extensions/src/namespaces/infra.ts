import { AdminAfterBuild } from "@webiny/project/extensions/index.js";
import { AdminAfterDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { AdminBeforeBuild } from "@webiny/project/extensions/index.js";
import { AdminBeforeDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { AdminBeforeWatch } from "@webiny/project/extensions/index.js";
import { AdminStackOutputValue } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiAfterBuild } from "@webiny/project/extensions/index.js";
import { ApiAfterDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiBeforeBuild } from "@webiny/project/extensions/index.js";
import { ApiBeforeDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiBeforeWatch } from "@webiny/project/extensions/index.js";
import { ApiMaxBundleSize } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiStackOutputValue } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiWebFunction } from "@webiny/project-extensions-aws/extensions/index.js";
import { CoreAfterBuild } from "@webiny/project/extensions/index.js";
import { CoreAfterDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { CoreBeforeBuild } from "@webiny/project/extensions/index.js";
import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { CoreBeforeWatch } from "@webiny/project/extensions/index.js";
import { CoreStackOutputValue } from "@webiny/project-extensions-aws/extensions/index.js";
import { EnvVar } from "@webiny/project/extensions/index.js";
import { ProductionEnvironments } from "@webiny/project/extensions/index.js";
import { PulumiResourceNamePrefix } from "@webiny/project-extensions-aws/extensions/index.js";
import { CiIs } from "@webiny/project/extensions/infra/index.js";
import { CiIsNot } from "@webiny/project/extensions/infra/index.js";
import { IsLocalDev } from "@webiny/project/extensions/infra/index.js";
import { IsNotLocalDev } from "@webiny/project/extensions/infra/index.js";
import { EnvIs } from "@webiny/project/extensions/infra/index.js";
import { EnvIsNot } from "@webiny/project/extensions/infra/index.js";
import { EnvIsNotProd } from "@webiny/project/extensions/infra/index.js";
import { EnvIsProd } from "@webiny/project/extensions/infra/index.js";
import { useEnv } from "@webiny/project/extensions/infra/index.js";
import { Encryption as AwsEncryption } from "@webiny/project-extensions-aws/extensions/index.js";
import { Hashing as AwsHashing } from "@webiny/project-extensions-aws/extensions/index.js";
import { Encryption as StandaloneEncryption } from "@webiny/project-extensions-standalone/extensions/index.js";
import { Hashing as StandaloneHashing } from "@webiny/project-extensions-standalone/extensions/index.js";
import { createHostingSwitch } from "~/hosting/createHostingSwitch.js";
import { AdminCustomDomains } from "@webiny/project-extensions-aws/extensions/index.js";
import { AdminPulumi } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiCustomDomains } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiLambdaFunction } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiPulumi } from "@webiny/project-extensions-aws/extensions/index.js";
import { AwsDefaultRegion } from "@webiny/project-extensions-aws/extensions/index.js";
import { AwsTags } from "@webiny/project-extensions-aws/extensions/index.js";
import { BlueGreenDeployments } from "@webiny/project-extensions-aws/extensions/index.js";
import { CorePulumi } from "@webiny/project-extensions-aws/extensions/index.js";
import { DynamoDb } from "@webiny/project-extensions-aws/extensions/index.js";
import { OpenSearch } from "@webiny/project-extensions-aws/extensions/index.js";
import { AuroraPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import { TenantStorageAuroraPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import { Supabase, TenantStorageSupabase } from "@webiny/supabase";
import { PlanetScale, TenantStoragePlanetScale } from "@webiny/planetscale";
import { S3BucketVersioning } from "@webiny/project-extensions-aws/extensions/index.js";
import { Vpc } from "@webiny/project-extensions-aws/extensions/index.js";
import { DiskFileStorage } from "@webiny/project-extensions-standalone/extensions/index.js";
import { Postgres } from "@webiny/project-extensions-standalone/extensions/index.js";
import { Pglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { Sqlite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { S3FileStorage } from "@webiny/project-extensions-standalone/extensions/index.js";
import { TenantStoragePglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { TenantStoragePostgres } from "@webiny/project-extensions-standalone/extensions/index.js";

export { useEnv };

/*
 * The AWS versions pass the secrets as build params, baked into the API bundle; the standalone
 * versions pass them as env vars, which the standalone API reads when it starts.
 */
const Encryption = createHostingSwitch("Infra.Crypto.Encryption", {
    aws: AwsEncryption,
    standalone: StandaloneEncryption
});
const Hashing = createHostingSwitch("Infra.Crypto.Hashing", {
    aws: AwsHashing,
    standalone: StandaloneHashing
});

/*
 * Standalone file storage, one tag per storage, each with every setting it needs:
 * `<Infra.FileStorage.Disk />` keeps files in a folder on disk, `<Infra.FileStorage.S3 />` in an
 * S3-compatible bucket.
 */
const FileStorage = {
    Disk: DiskFileStorage,
    S3: S3FileStorage
};

// Settings of the File Manager bucket, a Core app resource.
const S3Bucket = {
    Versioning: S3BucketVersioning
};

/**
 * Infrastructure extensions for every hosting type. An extension that only works in some
 * hosting types says so with the `hosting` tag in its definition, and throws when rendered in a
 * project of another, e.g. `Infra.Vpc` in a standalone project.
 */
export const Infra = {
    // Grouped crypto config surface.
    Crypto: {
        Encryption,
        Hashing
    },
    // Kept top-level for backward compatibility (prefer Infra.Crypto.Encryption going forward).
    Encryption,
    EnvVar,

    // AWS.
    Vpc,
    BlueGreenDeployments,
    // Kept top-level for backward compatibility (prefer Infra.Core.OpenSearch going forward).
    OpenSearch,
    PulumiResourceNamePrefix,
    ProductionEnvironments,
    Aws: {
        DefaultRegion: AwsDefaultRegion,
        Tags: AwsTags
    },
    Env: {
        useEnv,
        Is: EnvIs,
        IsNot: EnvIsNot,
        IsProd: EnvIsProd,
        IsNotProd: EnvIsNotProd
    },

    // Standalone.
    FileStorage,

    Ci: {
        Is: CiIs,
        IsNot: CiIsNot
    },
    IsLocalDev,
    IsNotLocalDev,
    Admin: {
        BeforeBuild: AdminBeforeBuild,
        BeforeWatch: AdminBeforeWatch,
        AfterBuild: AdminAfterBuild,
        BeforeDeploy: AdminBeforeDeploy,
        AfterDeploy: AdminAfterDeploy,
        Pulumi: AdminPulumi,
        CustomDomains: AdminCustomDomains,
        StackOutputValue: AdminStackOutputValue
    },
    Api: {
        BeforeBuild: ApiBeforeBuild,
        BeforeWatch: ApiBeforeWatch,
        AfterBuild: ApiAfterBuild,
        BeforeDeploy: ApiBeforeDeploy,
        AfterDeploy: ApiAfterDeploy,
        Pulumi: ApiPulumi,
        CustomDomains: ApiCustomDomains,
        StackOutputValue: ApiStackOutputValue,
        LambdaFunction: ApiLambdaFunction,
        MaxBundleSize: ApiMaxBundleSize,
        WebFunction: ApiWebFunction
    },
    Core: {
        BeforeBuild: CoreBeforeBuild,
        BeforeDeploy: CoreBeforeDeploy,
        BeforeWatch: CoreBeforeWatch,
        AfterBuild: CoreAfterBuild,
        AfterDeploy: CoreAfterDeploy,
        Pulumi: CorePulumi,
        StackOutputValue: CoreStackOutputValue,
        // The project's main storage, exactly one of these databases on every hosting type.
        // AWS: DynamoDB.
        DynamoDb,
        // Postgres on AWS: an Aurora cluster Webiny creates.
        AuroraPostgres,
        // Postgres in a Supabase project, through its shared pooler: AWS (no VPC) and standalone.
        Supabase,
        // Postgres on a PlanetScale branch, through its PgBouncer: AWS (no VPC), standalone and
        // Cloudflare.
        PlanetScale,
        // Standalone: a SQLite file.
        Sqlite,
        // Standalone: a Postgres server you run.
        Postgres,
        // Standalone: PGlite, which `watch` / `serve` start next to the api. Development only.
        Pglite,
        /*
         * Extra storages tenants can be placed on. Anything under `TenantStorage` is an extra
         * storage; the main storage, root's, is one of the components above.
         */
        TenantStorage: {
            // AWS.
            AuroraPostgres: TenantStorageAuroraPostgres,
            // A Supabase database, through its shared pooler.
            Supabase: TenantStorageSupabase,
            // A PlanetScale Postgres database, through its PgBouncer.
            PlanetScale: TenantStoragePlanetScale,
            // Standalone.
            Postgres: TenantStoragePostgres,
            Pglite: TenantStoragePglite
        },
        // Adds to `Infra.Core.DynamoDb`; no storage of its own.
        OpenSearch,
        S3Bucket
    }
};
