import {
    AdminAfterBuild,
    AdminBeforeBuild,
    AdminBeforeWatch,
    ApiAfterBuild,
    ApiBeforeBuild,
    ApiBeforeWatch,
    CoreAfterBuild,
    CoreBeforeBuild,
    CoreBeforeWatch,
    ProductionEnvironments
} from "@webiny/project/extensions/index.js";
import { AdminAfterDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { AdminBeforeDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiAfterDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiBeforeDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { CoreAfterDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { PulumiResourceNamePrefix } from "@webiny/project-extensions-aws/extensions/index.js";

import { CorePulumi, ApiPulumi, AdminPulumi } from "./pulumi/extensions/index.js";

import {
    AdminCustomDomains,
    ApiCustomDomains,
    AwsTags,
    BlueGreenDeployments,
    DynamoDb,
    S3BucketVersioning,
    Vpc
} from "./pulumi/extensions/index.js";

import { OpenSearch } from "./extensions/OpenSearch.js";
import { AuroraPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import { TenantStorageAuroraPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import { AdminStackOutputValue } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiStackOutputValue } from "@webiny/project-extensions-aws/extensions/index.js";
import { CoreStackOutputValue } from "@webiny/project-extensions-aws/extensions/index.js";
import { AwsDefaultRegion } from "@webiny/project-extensions-aws/extensions/AwsDefaultRegion.js";
import { ApiLambdaFunction } from "./extensions/ApiLambdaFunction.js";
import { EnvVar } from "@webiny/project/extensions/index.js";
import { Encryption } from "@webiny/project-extensions-aws/extensions/index.js";
import { Hashing } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiMaxBundleSize } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiWebFunction } from "@webiny/project-extensions-aws/extensions/index.js";
import {
    EnvIs,
    EnvIsNot,
    EnvIsProd,
    EnvIsNotProd,
    useEnv,
    CiIs,
    CiIsNot
} from "@webiny/project/extensions/infra/index.js";

export { useEnv };

// Settings of the File Manager bucket, a Core app resource.
const S3Bucket = {
    Versioning: S3BucketVersioning
};

export const Infra = {
    // Grouped crypto config surface.
    Crypto: {
        Encryption,
        Hashing
    },
    // Kept top-level for backward compatibility (prefer Infra.Crypto.Encryption going forward).
    Encryption,
    Vpc,
    BlueGreenDeployments,
    // Kept top-level for backward compatibility (prefer Infra.Core.OpenSearch going forward).
    OpenSearch,
    PulumiResourceNamePrefix,
    ProductionEnvironments,
    EnvVar,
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
    Ci: {
        Is: CiIs,
        IsNot: CiIsNot
    },
    Admin: {
        BeforeBuild: AdminBeforeBuild,
        BeforeDeploy: AdminBeforeDeploy,
        BeforeWatch: AdminBeforeWatch,
        AfterBuild: AdminAfterBuild,
        AfterDeploy: AdminAfterDeploy,
        Pulumi: AdminPulumi,
        CustomDomains: AdminCustomDomains,
        StackOutputValue: AdminStackOutputValue
    },
    Api: {
        BeforeBuild: ApiBeforeBuild,
        BeforeDeploy: ApiBeforeDeploy,
        BeforeWatch: ApiBeforeWatch,
        AfterBuild: ApiAfterBuild,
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
        // The project's main storage: exactly one of these.
        DynamoDb,
        // An Aurora cluster Webiny creates.
        AuroraPostgres,
        /*
         * Extra storages tenants can be placed on. Anything under `TenantStorage` is an extra
         * storage; the main storage, root's, is one of the components above.
         */
        TenantStorage: {
            AuroraPostgres: TenantStorageAuroraPostgres
        },
        // Adds to `Infra.Core.DynamoDb`; no storage of its own.
        OpenSearch,
        S3Bucket
    }
};
