import path from "path";
import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import type { PulumiApp, PulumiAppModule } from "@webiny/pulumi";
import { createAppModule } from "@webiny/pulumi";
import { createLambdaRole, getCommonLambdaEnvVariables } from "../lambdaUtils.js";
import { CoreOutput, VpcConfig } from "~/pulumi/apps/index.js";
import { getAwsAccountId, getAwsRegion } from "../awsUtils.js";
import { LAMBDA_RUNTIME } from "~/pulumi/constants.js";
import { ApiGraphqlWeb } from "./ApiGraphqlWeb.js";
import { isRouteNameAllowed } from "./isRouteNameAllowed.js";

interface GraphqlParams {
    env: Record<string, any>;
}

export interface AddRouteParams {
    /**
     * Must be in kebab case (a-z, 0-9 and -) when the route goes to API Gateway.
     */
    name: string;
    path: `/${string}`;
    method: "DELETE" | "GET" | "HEAD" | "PATCH" | "POST" | "PUT" | "OPTIONS" | "ANY";
}

export type ApiGraphql = PulumiAppModule<typeof ApiGraphql>;

export const ApiGraphql = createAppModule({
    name: "ApiGraphql",
    config(app: PulumiApp, params: GraphqlParams) {
        const policy = createGraphqlLambdaPolicy(app);
        const role = createLambdaRole(app, {
            name: "api-lambda-role",
            policy: policy.output
        });

        const graphql = app.addResource(aws.lambda.Function, {
            name: "graphql",
            config: {
                description: "Webiny's GraphQL APIs",
                runtime: LAMBDA_RUNTIME,
                handler: "handler.handler",
                role: role.output.arn,
                timeout: 30,
                memorySize: 1024,
                code: new pulumi.asset.AssetArchive({
                    ".": new pulumi.asset.FileArchive(
                        path.join(app.paths.workspace, "graphql/build")
                    )
                }),
                environment: {
                    variables: getCommonLambdaEnvVariables().apply(value => ({
                        ...value,
                        ...params.env,
                        AWS_NODEJS_CONNECTION_REUSE_ENABLED: "1"
                    }))
                },
                vpcConfig: app.getModule(VpcConfig).functionVpcConfig,
                loggingConfig: {
                    logFormat: "JSON"
                }
            }
        });

        /*
         * A scheduled EventBridge rule that invokes the GraphQL Lambda. The event needs a `detail`,
         * or the Lambda's EventBridge input type does not recognise it.
         */
        const addScheduledRule = (rule: {
            name: string;
            description: string;
            scheduleExpression: string;
            detailType: string;
        }) => {
            const eventRule = app.addResource(aws.cloudwatch.EventRule, {
                name: `${rule.name}-event-rule`,
                config: {
                    description: rule.description,
                    scheduleExpression: rule.scheduleExpression
                }
            });

            app.addResource(aws.lambda.Permission, {
                name: `${rule.name}-event-target-permission`,
                config: {
                    action: "lambda:InvokeFunction",
                    function: graphql.output.arn,
                    principal: "events.amazonaws.com",
                    statementId: `allow-rule-invoke-${rule.name}-event-rule`
                }
            });

            app.addResource(aws.cloudwatch.EventTarget, {
                name: `${rule.name}-event-rule-target`,
                config: {
                    rule: eventRule.output.name,
                    arn: graphql.output.arn,
                    input: JSON.stringify({
                        source: "webiny.events",
                        "detail-type": rule.detailType,
                        detail: {}
                    })
                }
            });
        };

        addScheduledRule({
            name: "empty-trash-bin",
            description: "Enable us to empty the trash-bin ever day",
            scheduleExpression: "cron(0 3 * * ? *)",
            detailType: "WebinyEmptyTrashBin"
        });

        addScheduledRule({
            name: "delete-temporary-uploads",
            description: "Deletes the temporary files users uploaded more than 7 days ago",
            scheduleExpression: "cron(30 3 * * ? *)",
            detailType: "WebinyDeleteTemporaryUploads"
        });

        /*
         * The activity log's stale-value sweep. Weekly, because it searches the whole activity
         * record model, which is costly on a large project, and saving the same entry again
         * already clears a stranded record. What is left is the abandoned tail, which can wait a
         * week. Sunday 04:00 UTC, after the daily rules. In a project without the activity log,
         * the Lambda returns without starting anything.
         */
        addScheduledRule({
            name: "activity-log-sweep",
            description: "Clears content values from activity records whose summary job never ran",
            scheduleExpression: "cron(0 4 ? * SUN *)",
            detailType: "WebinyActivityLogSweep"
        });

        return {
            role,
            policy,
            functions: {
                graphql
            },
            addRoute: (routeParams: AddRouteParams) => {
                // With the web function there is no HTTP API Gateway: the route goes to the web
                // function, whose router matches the method. The name isn't used here, so it isn't
                // checked either.
                const graphqlWeb = app.getModule(ApiGraphqlWeb, { optional: true });
                if (graphqlWeb) {
                    graphqlWeb.addRoute(routeParams.path);
                    return;
                }

                if (!isRouteNameAllowed(routeParams.name)) {
                    console.log(`Route name is not allowed: "${routeParams.name}".`);
                    return;
                }

                const apiGateway: any = app.resources.apiGateway;
                if (!apiGateway) {
                    console.log(
                        "Could not add route because there is no apiGateway in the resources."
                    );
                    return;
                }
                return apiGateway.addRoute(routeParams.name, {
                    path: routeParams.path,
                    method: routeParams.method,
                    function: graphql.output.arn
                });
            }
        };
    }
});

function createGraphqlLambdaPolicy(app: PulumiApp) {
    const coreOutput = app.getModule(CoreOutput);
    const awsAccountId = getAwsAccountId(app);
    const awsRegion = getAwsRegion(app);

    return app.addResource(aws.iam.Policy, {
        name: "ApiGraphqlLambdaPolicy",
        config: {
            description: "This policy enables access to Dynamodb, S3, Lambda and Cognito IDP",
            // Core is pulumi.Output, so we need to run apply() to resolve policy based on it
            policy: pulumi.all([coreOutput]).apply(([core]) => {
                const policy: aws.iam.PolicyDocument = {
                    Version: "2012-10-17",
                    Statement: [
                        // The core's DynamoDB tables: only the OpenSearch one, if any, with
                        // `<Infra.AuroraPostgres />`.
                        ...createDynamoDbStatements(core),
                        {
                            Sid: "PermissionForS3",
                            Effect: "Allow",
                            Action: [
                                "s3:ListBucket",
                                "s3:GetObjectAcl",
                                "s3:DeleteObject",
                                "s3:PutObjectAcl",
                                "s3:PutObject",
                                "s3:GetObject"
                            ],
                            Resource: [
                                pulumi.interpolate`arn:aws:s3:::${core.fileManagerBucketId}`,
                                pulumi.interpolate`arn:aws:s3:::${core.fileManagerBucketId}/*`
                            ]
                        },
                        {
                            Sid: "PermissionForLambda",
                            Effect: "Allow",
                            Action: ["lambda:InvokeFunction"],
                            Resource: pulumi.interpolate`arn:aws:lambda:${awsRegion}:${awsAccountId}:function:*`
                        },
                        {
                            Sid: "PermissionForCognitoIdp",
                            Effect: "Allow",
                            Action: "cognito-idp:*",
                            Resource: `${core.cognitoUserPoolArn}`
                        },
                        {
                            Sid: "PermissionForEventBus",
                            Effect: "Allow",
                            Action: "events:PutEvents",
                            Resource: core.eventBusArn
                        },
                        {
                            Sid: "PermissionForCloudfront",
                            Effect: "Allow",
                            Action: "cloudfront:CreateInvalidation",
                            Resource: pulumi.interpolate`arn:aws:cloudfront::${awsAccountId}:distribution/*`
                        },
                        // Attach permissions for elastic search domain as well (if ES is enabled).
                        ...(core.opensearchDomainArn
                            ? [
                                  {
                                      Sid: "PermissionForOS",
                                      Effect: "Allow" as const,
                                      Action: "es:*",
                                      Resource: [
                                          `${core.opensearchDomainArn}`,
                                          `${core.opensearchDomainArn}/*`
                                      ]
                                  }
                              ]
                            : [])
                    ]
                };

                return policy;
            })
        }
    });
}

/*
 * Every DynamoDB action on the core's tables that exist: the primary and audit logs ones (none with
 * `<Infra.AuroraPostgres />`) and the OpenSearch one (with OpenSearch). No statement without
 * tables.
 */
function createDynamoDbStatements(core: {
    primaryDynamodbTableArn: string | undefined;
    auditLogsDynamodbTableArn: string | undefined;
    opensearchDynamodbTableArn: string | undefined;
}): aws.iam.PolicyStatement[] {
    const tableArns = [
        core.primaryDynamodbTableArn,
        core.auditLogsDynamodbTableArn,
        core.opensearchDynamodbTableArn
    ].filter((arn): arn is string => Boolean(arn));

    if (!tableArns.length) {
        return [];
    }

    return [
        {
            Sid: "PermissionForDynamodb",
            Effect: "Allow",
            Action: [
                "dynamodb:BatchGetItem",
                "dynamodb:BatchWriteItem",
                "dynamodb:ConditionCheckItem",
                "dynamodb:CreateBackup",
                "dynamodb:CreateTable",
                "dynamodb:CreateTableReplica",
                "dynamodb:DeleteBackup",
                "dynamodb:DeleteItem",
                "dynamodb:DeleteTable",
                "dynamodb:DeleteTableReplica",
                "dynamodb:DescribeBackup",
                "dynamodb:DescribeContinuousBackups",
                "dynamodb:DescribeContributorInsights",
                "dynamodb:DescribeExport",
                "dynamodb:DescribeKinesisStreamingDestination",
                "dynamodb:DescribeLimits",
                "dynamodb:DescribeReservedCapacity",
                "dynamodb:DescribeReservedCapacityOfferings",
                "dynamodb:DescribeStream",
                "dynamodb:DescribeTable",
                "dynamodb:DescribeTableReplicaAutoScaling",
                "dynamodb:DescribeTimeToLive",
                "dynamodb:DisableKinesisStreamingDestination",
                "dynamodb:EnableKinesisStreamingDestination",
                "dynamodb:ExportTableToPointInTime",
                "dynamodb:GetItem",
                "dynamodb:GetRecords",
                "dynamodb:GetShardIterator",
                "dynamodb:ListBackups",
                "dynamodb:ListContributorInsights",
                "dynamodb:ListExports",
                "dynamodb:ListStreams",
                "dynamodb:ListTables",
                "dynamodb:ListTagsOfResource",
                "dynamodb:PartiQLDelete",
                "dynamodb:PartiQLInsert",
                "dynamodb:PartiQLSelect",
                "dynamodb:PartiQLUpdate",
                "dynamodb:PurchaseReservedCapacityOfferings",
                "dynamodb:PutItem",
                "dynamodb:Query",
                "dynamodb:RestoreTableFromBackup",
                "dynamodb:RestoreTableToPointInTime",
                "dynamodb:Scan",
                "dynamodb:UpdateContinuousBackups",
                "dynamodb:UpdateContributorInsights",
                "dynamodb:UpdateItem",
                "dynamodb:UpdateTable",
                "dynamodb:UpdateTableReplicaAutoScaling",
                "dynamodb:UpdateTimeToLive"
            ],
            Resource: tableArns.flatMap(arn => [arn, `${arn}/*`])
        }
    ];
}
