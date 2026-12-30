import React from "react";
import {
    AdminBeforeBuild,
    AdminBeforeWatch,
    ApiAfterBuild,
    ApiBeforeWatch,
    ExtensionDefinitions,
    Project,
    ProjectDecorator,
    ProjectImplementation
} from "@webiny/project/extensions/index.js";
import { AdminAfterDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { AfterDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiAfterDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiBeforeDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { BeforeDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/extensions/index.js";
import { createPathResolver } from "@webiny/project";
import { CliCommand } from "@webiny/cli-core/extensions/index.js";
import { CorePulumi } from "~/pulumi/extensions/CorePulumi.js";
import "./registerExtensionImplementations.js";

const p = createPathResolver(import.meta.dirname);

export const ProjectAws = () => {
    return (
        <>
            <Project />

            {/* Set database setup output value in Core stack */}
            <CorePulumi src={p("ProjectAws/SetDatabaseSetupOutput.js")} />

            {/* Stack Output Services */}
            <ProjectImplementation src={p("ProjectAws/CoreStackOutputService.js")} singleton />
            <ProjectImplementation src={p("ProjectAws/ApiStackOutputService.js")} singleton />
            <ProjectImplementation src={p("ProjectAws/AdminStackOutputService.js")} singleton />

            <ProjectImplementation src={p("../features/InvokeLambdaFunction.js")} singleton />
            <ProjectImplementation src={p("../features/ApiGqlClient.js")} singleton />

            <AdminAfterDeploy src={p("ProjectAws/UploadAdminAppToS3.js")} />

            <ApiAfterDeploy src={p("ProjectAws/AutoInstall/AutoInstallAfterApiDeploy.js")} />
            <ExtensionDefinitions src={p("definitions.js")} />
            <ExtensionDefinitions src={p("ProjectAws/definitions.js")} />

            {/* Admin env vars */}
            <AdminBeforeBuild src={p("ProjectAws/SetAdminEnvVars/SetAdminEnvVarsBeforeBuild.js")} />
            <AdminBeforeWatch src={p("ProjectAws/SetAdminEnvVars/SetAdminEnvVarsBeforeWatch.js")} />

            {/* Deployment gates — AWS-only (there is no Pulumi stack output to check off-AWS) */}
            {/* First, so its message wins: watch can't reach Aurora, deployed or not. */}
            <ApiBeforeWatch src={p("ProjectAws/RefuseApiWatchWithPostgres.js")} />
            <ApiBeforeWatch src={p("ProjectAws/EnsureApiDeployedBeforeWatch.js")} />
            <AdminBeforeBuild src={p("ProjectAws/EnsureApiDeployedBeforeAdminBuild.js")} />
            <AdminBeforeWatch src={p("ProjectAws/EnsureApiDeployedBeforeAdminWatch.js")} />
            <ApiBeforeDeploy src={p("ProjectAws/EnsureCoreDeployedBeforeApiDeploy.js")} />
            {/*
             * The core's default storage checks, for `deploy api` on its own: it would otherwise put an API
             * for one database on a core deployed with another. Keep the same checks, in the same order,
             * as the core's below: the order decides whose message wins.
             */}
            <ApiBeforeDeploy src={p("ProjectAws/RefuseSecondMainStorageBeforeApiDeploy.js")} />
            <ApiBeforeDeploy
                src={p("ProjectAws/EnsureDefaultStorageUnchangedBeforeApiDeploy.js")}
            />
            <ApiBeforeDeploy src={p("ProjectAws/EnsurePostgresSetupUnchangedBeforeApiDeploy.js")} />
            <ApiBeforeDeploy src={p("ProjectAws/EnsureMainStorageDeclaredBeforeApiDeploy.js")} />
            <ApiBeforeDeploy
                src={p("ProjectAws/EnsureDynamoDbPresetUnchangedBeforeApiDeploy.js")}
            />
            <CoreBeforeDeploy src={p("ProjectAws/ValidateProductionPulumiState.js")} />
            <CoreBeforeDeploy src={p("ProjectAws/RefuseSecondMainStorage.js")} />
            {/* Before the checks that say to retire a storage or to destroy the project. */}
            <CoreBeforeDeploy src={p("ProjectAws/EnsureDefaultStorageUnchanged.js")} />
            <CoreBeforeDeploy src={p("ProjectAws/EnsurePostgresSetupUnchanged.js")} />
            {/* After the refusal above: a Postgres core that lost its line is told to put it back. */}
            <CoreBeforeDeploy src={p("ProjectAws/EnsureMainStorageDeclared.js")} />
            <CoreBeforeDeploy src={p("ProjectAws/EnsureDynamoDbPresetUnchanged.js")} />
            {/* After the refusals above: a switch they allow goes ahead, with a warning. */}
            <CoreBeforeDeploy src={p("ProjectAws/WarnOnDefaultStorageChange.js")} />

            {/*
             * Tenant storages (<Infra.Core.TenantStorage.AuroraPostgres>): rendered here, once, and
             * each hook reads every declaration from the config. The guard runs even when a
             * declaration is deleted, and the output it compares with is written on every deploy.
             * Without declarations, only the storages line is printed and an empty list is written.
             */}
            <CoreBeforeDeploy
                src={p("ProjectAws/TenantStorages/ValidateTenantStoragesBeforeCoreDeploy.js")}
            />
            <CoreBeforeDeploy src={p("ProjectAws/TenantStorages/EnsureStoragesNotRemoved.js")} />
            <CorePulumi src={p("ProjectAws/TenantStorages/AddTenantStorages.js")} />
            <ProjectDecorator src={p("ProjectAws/TenantStorages/ApplyTenantStoragesApiEntry.js")} />
            <ApiAfterBuild src={p("ProjectAws/TenantStorages/CopyPgModulesForTenantStorages.js")} />

            {/* Deploy-time hooks — standalone hosting type has no deploy command, so these are AWS-only */}
            <BeforeDeploy src={p("ProjectAws/EnsureTelemetryEnabledForOss.js")} />
            <BeforeDeploy src={p("ProjectAws/ValidateEncryptionBeforeDeploy.js")} />
            <AdminAfterDeploy src={p("ProjectAws/TelemetryNoLongerNewUser.js")} />

            {/* AWS credentials check */}
            <BeforeDeploy src={p("ProjectAws/EnsureAwsCredentialsBeforeDeploy.js")} />

            {/* Blue-green */}
            <CliCommand src={p("ProjectAws/BlueGreenDeployments/SetPrimaryVariantCliCommand.js")} />
            <BeforeDeploy src={p("ProjectAws/BlueGreenDeployments/EnsureVariantBeforeDeploy.js")} />
            <AfterDeploy
                src={p("ProjectAws/BlueGreenDeployments/PrintDeploymentInfoAfterDeploy.js")}
            />
        </>
    );
};
