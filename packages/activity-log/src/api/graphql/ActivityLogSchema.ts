import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { ErrorResponse } from "@webiny/api-graphql";
import { ListResponse } from "@webiny/api-graphql";
import { ListActivityRecordsUseCase } from "~/api/features/activityRecords/ListActivityRecords/index.js";
import { ActivitySummaryConfig } from "~/api/features/summariseActivity/index.js";
import { ActivityRecordToGraphQLMapper } from "./ActivityRecordToGraphQLMapper.js";

interface ListRecordsArgs {
    targetType: string;
    targetId: string;
    modelId: string;
    revision?: string | null;
    actorId?: string | null;
    limit?: number | null;
    after?: string | null;
}

/**
 * The activity timeline query, on the admin's `/graphql`.
 *
 * Only there, by construction: the CMS read and preview endpoints are schemas the CMS builds itself,
 * and a factory registered here never reaches them. Those endpoints serve published content, often
 * to a public API key, and who changed what is internal editorial information.
 */
class ActivityLogSchemaImpl implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("activityLog/ActivityLogSchema");

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            type ActivityLogError {
                code: String
                message: String
                data: JSON
            }

            type ActivityLogActor {
                id: String!
                type: String!
                displayName: String
            }

            type ActivityLogChange {
                """
                The field's path from the entry's root. Never a value: a record says which fields
                changed, never what they changed to.
                """
                path: String!
                """
                The field's label when the change was recorded, so an old record stays legible
                after the field is renamed.
                """
                label: String!
                """
                Set only for structural changes: added, removed, moved or replaced.
                """
                operation: String
            }

            type ActivityLogSubject {
                id: String!
                label: String!
            }

            type ActivityLogRecord {
                id: ID!
                targetType: String!
                targetId: String!
                revision: String!
                timestamp: DateTime!
                """
                Blank when the reader lacks the activityLog.actor permission. The record is still
                returned: leaving it out would suggest nothing happened.
                """
                actor: ActivityLogActor!
                action: String!
                source: String!
                """
                Shared by every record one operation produced, so a bulk action groups.
                """
                correlationId: String!
                changeset: [ActivityLogChange!]!
                """
                True when more fields changed than the record lists, and the rest were rolled up
                to a common parent.
                """
                truncated: Boolean!
                """
                The part of the target the action was about, such as a workflow step.
                """
                subject: ActivityLogSubject
                """
                Whether a note was left with a review decision. The note itself is never stored.
                """
                hasNote: Boolean!
                """
                A sentence describing what changed in this save, when there is one. Null for most
                records, and a client must still describe the record from its changeset.

                Unlike the changeset, a summary may quote content: it says what the text now says.
                """
                summary: String
                """
                How the summary was produced: "deterministic" when rendered from the recorded
                values, "ai" when written by a model. Null without a summary. A model's sentence
                can be wrong, and a client should say which kind it shows.
                """
                summaryKind: String
                """
                The run of saves this record belongs to: the run it joined, or its own id. Never
                null, so a client groups by it without a special case.
                """
                summaryRunId: ID!
                """
                True while a summary is being written for this record. Goes false once it settles,
                and also once it has waited too long, so a client may poll while it is true.
                """
                summaryPending: Boolean!
            }

            type ActivityLogListMeta {
                """
                Opaque. Pass it back as "after" for the next page; don't parse it.
                """
                cursor: String
                hasMoreItems: Boolean!
            }

            type ActivityLogListResponse {
                data: [ActivityLogRecord!]
                meta: ActivityLogListMeta
                error: ActivityLogError
            }

            type ActivityLogQuery {
                """
                An entry's activity timeline, newest first. Needs the activityLog.timeline
                permission and read access to the entry.
                """
                listRecords(
                    targetType: String!
                    targetId: ID!
                    modelId: ID!
                    revision: String
                    actorId: String
                    limit: Int
                    after: String
                ): ActivityLogListResponse!
            }

            extend type Query {
                activityLog: ActivityLogQuery
            }
        `);

        builder.addResolver({
            path: "Query.activityLog",
            dependencies: [],
            resolver: () => () => ({})
        });

        builder.addResolver<ListRecordsArgs>({
            path: "ActivityLogQuery.listRecords",
            dependencies: [ListActivityRecordsUseCase, ActivitySummaryConfig],
            resolver: (
                listRecords: ListActivityRecordsUseCase.Interface,
                summaryConfig: ActivitySummaryConfig.Interface
            ) => {
                return async ({ args }) => {
                    const result = await listRecords.execute({
                        target: { type: args.targetType, id: args.targetId },
                        modelId: args.modelId,
                        revision: args.revision ?? undefined,
                        actorId: args.actorId ?? undefined,
                        limit: args.limit ?? undefined,
                        cursor: args.after ?? null
                    });

                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }

                    const records = result.value.records.map(record =>
                        ActivityRecordToGraphQLMapper.toGraphQL(
                            record,
                            summaryConfig.pendingGraceMs
                        )
                    );

                    return new ListResponse(records, {
                        cursor: result.value.cursor,
                        hasMoreItems: result.value.hasMore
                    });
                };
            }
        });

        return builder;
    }
}

export const ActivityLogSchema = GraphQLSchemaFactory.createImplementation({
    implementation: ActivityLogSchemaImpl,
    dependencies: []
});
