import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import type { PulumiApp } from "@webiny/pulumi";
import type { CoreVpc } from "./CoreVpc.js";

export interface CoreVpcEndpointsParams {
    vpc: Pick<CoreVpc, "vpc" | "subnets" | "routeTables">;
    region: pulumi.Input<string>;
    /* The default storage is a Postgres one: a main storage, or a tenant storage marked `default`. */
    usesPostgres: boolean;
}

/**
 * The VPC endpoints of `<Infra.Vpc useVpcEndpoints />`: gateways for S3 and DynamoDB, interfaces for
 * SQS and EventBridge. With a Postgres default storage there's no DynamoDB endpoint: nothing in the
 * VPC talks to DynamoDB.
 */
export const addCoreVpcEndpoints = (app: PulumiApp, params: CoreVpcEndpointsParams) => {
    const { vpc, subnets, routeTables } = params.vpc;
    const { region } = params;

    app.addResource(aws.ec2.VpcEndpoint, {
        name: "vpc-s3-vpc-endpoint",
        config: {
            vpcId: vpc.output.id,
            serviceName: pulumi.interpolate`com.amazonaws.${region}.s3`,
            routeTableIds: [routeTables.privateSubnets.output.id]
        }
    });

    if (!params.usesPostgres) {
        addDynamoDbGatewayEndpoint(app, params);
    }

    app.addResource(aws.ec2.VpcEndpoint, {
        name: "vpc-sqs-vpc-endpoint",
        config: {
            vpcId: vpc.output.id,
            serviceName: pulumi.interpolate`com.amazonaws.${region}.sqs`,
            vpcEndpointType: "Interface",
            privateDnsEnabled: true,
            securityGroupIds: [vpc.output.defaultSecurityGroupId],
            subnetIds: subnets.private.map(subNet => subNet.output.id)
        }
    });

    app.addResource(aws.ec2.VpcEndpoint, {
        name: "vpc-events-vpc-endpoint",
        config: {
            vpcId: vpc.output.id,
            serviceName: pulumi.interpolate`com.amazonaws.${region}.events`,
            vpcEndpointType: "Interface",
            privateDnsEnabled: true,
            securityGroupIds: [vpc.output.defaultSecurityGroupId],
            subnetIds: subnets.private.map(subNet => subNet.output.id)
        }
    });
};

/**
 * The DynamoDB gateway endpoint: DynamoDB traffic from the private subnets goes to it instead of
 * through the NAT gateway. Gateway endpoints cost nothing. Added by `<Infra.Vpc useVpcEndpoints />`,
 * and on a DynamoDB default storage with a `<Infra.Core.TenantStorage.AuroraPostgres>`, whose API
 * functions run in the VPC.
 */
export const addDynamoDbGatewayEndpoint = (
    app: PulumiApp,
    params: Pick<CoreVpcEndpointsParams, "vpc" | "region">
) => {
    const { vpc, routeTables } = params.vpc;
    return app.addResource(aws.ec2.VpcEndpoint, {
        name: "vpc-dynamodb-vpc-endpoint",
        config: {
            vpcId: vpc.output.id,
            serviceName: pulumi.interpolate`com.amazonaws.${params.region}.dynamodb`,
            routeTableIds: [routeTables.privateSubnets.output.id]
        }
    });
};
