import React from "react";
import { z } from "zod";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { tenantStorageIdentitySchema } from "@webiny/project/tenantStorages/index.js";
import { HeadlessCmsPg } from "@webiny/api-headless-cms-pg/project.js";
import { AcoPg } from "@webiny/api-aco-pg/project.js";
import { auroraPostgresShape, minCapacityNotAboveMax } from "./AuroraPostgresCluster.js";

const { minCapacity, maxCapacity, readers, rdsProxy } = auroraPostgresShape;

export const tenantStorageAuroraPostgresParamsSchema = minCapacityNotAboveMax(
    z.object({
        ...tenantStorageIdentitySchema,
        minCapacity,
        maxCapacity,
        readers,
        rdsProxy
    })
);

export type TenantStorageAuroraPostgresParams = z.infer<
    typeof tenantStorageAuroraPostgresParamsSchema
>;

/**
 * An extra storage tenants can be placed on: an Aurora PostgreSQL Serverless v2 cluster of its own,
 * which the core app creates (with its secret and, with `rdsProxy`, an RDS Proxy) in the project's
 * VPC, with the same production protections as `<Infra.Core.AuroraPostgres />`. It can't point at
 * an existing cluster. Only tenants whose `settings.storage` names its `id` run on it; root and
 * every other tenant stay on the default storage (DynamoDB, DynamoDB + OpenSearch, or the cluster
 * of `<Infra.Core.AuroraPostgres />`), unless this one is marked with `default`: then it is the
 * default storage, and the project declares no main one. Needs a VPC: `<Infra.Vpc enabled />` (production has one by
 * default).
 *
 * Renders `<HeadlessCmsPg />` and `<AcoPg />`, which register only for tenants on a Postgres storage,
 * so a DynamoDB default keeps its own CMS. Everything else (the clusters, the API's connections, its
 * bundle, the schema setup and the deploy guard) is rendered once by `ProjectAws` and reads every
 * declaration from the config. Retire a storage (`retired`) before removing its declaration: the
 * deploy refuses to go on when a storage that wasn't retired disappears.
 */
export const TenantStorageAuroraPostgres = defineExtension({
    type: "Infra/TenantStorage/AuroraPostgres",
    tags: { runtimeContext: "project", hosting: "aws" },
    description:
        "Declare an extra storage tenants can be placed on: an Aurora PostgreSQL Serverless v2 cluster the core app creates.",
    multiple: true,
    paramsSchema: tenantStorageAuroraPostgresParamsSchema,
    render: () => {
        return (
            <>
                <HeadlessCmsPg />
                <AcoPg />
            </>
        );
    }
});
