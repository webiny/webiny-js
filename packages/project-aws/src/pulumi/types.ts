import { type GetAppStackOutput } from "~/abstractions/features/GetAppStackOutput.js";
import type { ApiStackOutputService } from "@webiny/project-extensions-aws/abstractions/services/ApiStackOutputService.js";

// TODO: split into this per-app stack outputs.
export interface IDefaultStackOutput extends GetAppStackOutput.StackOutput {
    deploymentId: string;
    region: string;
    /*
     * The core's DynamoDB table, and the `primaryDynamodbTable*` outputs below. Absent with
     * `<Infra.Core.AuroraPostgres />`: the core creates no DynamoDB table. The types stay
     * non-optional so existing code that reads them keeps compiling.
     */
    dynamoDbTable: string;
    iotAuthorizerName: string;
    apiDomain: string;
    apiUrl: string;
    graphqlLambdaRole: string;
    graphqlLambdaRoleName: string;
    fileManagerManageLambdaArn: string;
    fileManagerManageLambdaRole: string;
    fileManagerManageLambdaRoleName: string;
    cognitoUserPoolArn: string;
    cognitoAppClientId: string;
    cognitoUserPoolId: string;
    cognitoUserPoolPasswordPolicy: ApiStackOutputService.PasswordPolicy;
    websocketApiUrl: string;
    fileManagerBucketId: string;
    fileManagerBucketArn: string;
    primaryDynamodbTableArn: string;
    primaryDynamodbTableName: string;
    primaryDynamodbTableHashKey: string;
    primaryDynamodbTableRangeKey: string;
    eventBusName: string;
    eventBusArn: string;
    vpcPublicSubnetIds: string[] | undefined;
    vpcPrivateSubnetIds: string[] | undefined;
    vpcSecurityGroupIds: string[] | undefined;
    opensearchDomainArn: string | undefined;
    opensearchDomainEndpoint: string | undefined;
    opensearchDynamodbTableHashKey: string;
    opensearchDynamodbTableRangeKey: string;
    opensearchDynamodbTableArn: string | undefined;
    opensearchDynamodbTableName: string | undefined;
    appStorage: string;
    appDomain?: string;
    deliveryDomain?: string;
    /**
     * The api app's `schema-setup` function. Set with `<Infra.Core.AuroraPostgres />` only: other
     * apps' deploys invoke it to store their service manifests in the database.
     */
    schemaSetupLambdaArn?: string;
}
