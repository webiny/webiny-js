import React from "react";
import { Api } from "webiny/extensions";
import { Infra } from "webiny/extensions";
import { Project } from "webiny/extensions";
import { Cognito } from "@webiny/cognito";

/**
 * AWS-only extensions, rendered by webiny.config.tsx when WEBINY_HOSTING_TYPE !== "standalone".
 * Everything AWS/Pulumi-specific lives here so it never leaks into the standalone flavour.
 */
export const AwsExtensions = () => {
    return (
        <>
            {/* Infra (AWS/Pulumi) 👇 */}
            <Infra.ProductionEnvironments environments={["prod", "staging"]} />
            <Infra.PulumiResourceNamePrefix prefix={"myproj-"} />
            <Infra.Core.Pulumi src={"/extensions/MyCorePulumiHandler.ts"} />
            {/*<Infra.Admin.Pulumi src={"/extensions/adminCustomDomains/AdminCustomDomains.ts"} />*/}
            <Infra.Vpc enabled={false} />
            <Infra.Core.OpenSearch enabled={false} />
            <Infra.Aws.Tags tags={{ OWNER: "me", PROJECT: "my-project" }} />
            <Infra.Aws.Tags tags={{ OWNER2: "me2", PROJECT2: "my-project-2" }} />
            <Infra.Aws.DefaultRegion name={"eu-central-1"} />
            <Infra.Api.MaxBundleSize size={6291456} />
            {/* Default storage, picked by WEBINY_DB:
                - unset: DynamoDB
                - "planetscale": a PlanetScale Postgres branch, through its PgBouncer, configured
                  with PLANETSCALE_HOST, PLANETSCALE_BRANCH_ID, PLANETSCALE_APP_PASSWORD and
                  PLANETSCALE_MIGRATOR_PASSWORD (its roles set up once with
                  @webiny/planetscale/infra/planetscale-roles.sql) */}
            {process.env.WEBINY_DB === "planetscale" ? (
                <Infra.Core.PlanetScale
                    host={process.env.PLANETSCALE_HOST || ""}
                    branchId={process.env.PLANETSCALE_BRANCH_ID || ""}
                    appPassword={process.env.PLANETSCALE_APP_PASSWORD || ""}
                    migratorPassword={process.env.PLANETSCALE_MIGRATOR_PASSWORD || ""}
                />
            ) : (
                <Infra.Core.DynamoDb />
            )}
            {/* An extra storage tenants can be placed on, when PLANETSCALE_S1_APP_PASSWORD is set: the
                schema webiny_s1 of the same PlanetScale branch, with a role pair of its own (set up
                with planetscale-roles.sql). It also turns the Tenant Manager's storage picker on
                (webiny.config.tsx). */}
            {process.env.PLANETSCALE_S1_APP_PASSWORD && (
                <Infra.Core.TenantStorage.PlanetScale
                    id="ps-s1"
                    label="PlanetScale S1"
                    host={process.env.PLANETSCALE_HOST || ""}
                    branchId={process.env.PLANETSCALE_BRANCH_ID || ""}
                    schema="webiny_s1"
                    appRole="webiny_s1_app"
                    appPassword={process.env.PLANETSCALE_S1_APP_PASSWORD}
                    migratorRole="webiny_s1_migrator"
                    migratorPassword={process.env.PLANETSCALE_S1_MIGRATOR_PASSWORD || ""}
                />
            )}
            <Infra.Crypto.Encryption passphrase={"my-passphrase"} />
            {/* Optional server-side pepper folded into every hash (e.g. self-hosted auth passwords). */}
            <Infra.Crypto.Hashing pepper={"my-hashing-pepper"} />
            {/*<Infra.Api.LambdaFunction*/}
            {/*    functionSrc="/extensions/myLambdaFunction/handler.ts"*/}
            {/*    pulumiSrc="/extensions/myLambdaFunction/pulumi.ts"*/}
            {/*/>*/}
            {/*<Infra.Admin.CustomDomains*/}
            {/*    domains={["my.domain.com"]}*/}
            {/*    sslMethod="sni-only"*/}
            {/*    certificateArn="arn:aws:acm:us-east-1:636962863878:certificate/XXXX"*/}
            {/*/>*/}

            {/* Api 👇 */}
            <Api.Route method={"GET"} path={"/my-api-route"} src={"/extensions/MyApiRoute.ts"} />
            {/* Written with `:orderId` on purpose: API Gateway needs `{orderId}` and the router
                needs `:orderId`, and the extension converts for each. Either spelling should work. */}
            <Api.Route
                method={"GET"}
                path={"/my-api-echo/:orderId"}
                src={"/extensions/MyApiEchoRoute.ts"}
            />

            {/* Project 👇 */}
            {process.env.WEBINY_CLI_AUTO_INSTALL && (
                <Project.AutoInstall
                    adminUser={{
                        firstName: "Ad",
                        lastName: "Min",
                        email: "admin@webiny.com",
                        password: "12345678"
                    }}
                />
            )}

            {/* Auth: Cognito (AWS-managed IdP). */}
            <Cognito />
        </>
    );
};
