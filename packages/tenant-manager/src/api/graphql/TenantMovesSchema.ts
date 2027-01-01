import { ErrorResponse } from "@webiny/api-graphql";
import { Response } from "@webiny/api-graphql";
import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { CancelTenantMoveUseCase } from "../features/TenantMove/abstractions.js";
import { GetTenantMoveUseCase } from "../features/TenantMove/abstractions.js";
import { ListTenantMovesUseCase } from "../features/TenantMove/abstractions.js";
import { MoveTenantToStorageUseCase } from "../features/TenantMove/abstractions.js";
import { RetryTenantMoveUseCase } from "../features/TenantMove/abstractions.js";

/* Moving an installed tenant to another storage, for root's Tenant Manager. */
class TenantMovesSchemaImpl implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("tenant-manager/TenantMovesSchema");

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            enum TenantManagerTenantMoveStatus {
                running
                # It can be tried again. If the tenant was switched, it stays on its new storage.
                failed
                # Ended by root before the switch.
                canceled
                # The new storage has everything.
                finished
            }

            enum TenantManagerTenantMoveStepName {
                # That the new storage can take the tenant's data.
                check
                # All of the data.
                copy
                # The content of every copied record.
                verify
                # Users, roles, teams, API keys and logins are compared with the old storage once more.
                access
                # The tenant runs on the new storage from now on.
                switch
                # What still changed on the old storage is carried over.
                catchUp
            }

            type TenantManagerTenantMoveStep {
                name: TenantManagerTenantMoveStepName!
                startedOn: DateTime!
                finishedOn: DateTime
            }

            # How much of one kind of data is copied.
            type TenantManagerTenantMoveCopied {
                kind: ID!
                label: String!
                done: Int!
                # Not known for every kind before all of the data is copied.
                total: Int
            }

            type TenantManagerUnrecognisedRecords {
                count: Int!
                # Some of their keys.
                examples: [String!]!
            }

            type TenantManagerTenantMoveReport {
                # Records on the old storage that aren't in the copy.
                unrecognised: TenantManagerUnrecognisedRecords!
                # Models that no longer exist, but have entries, which were copied.
                missingModels: [String!]!
            }

            type TenantManagerTenantMoveRoundChanges {
                # The kind of data.
                kind: ID!
                added: Int!
                changed: Int!
                deleted: Int!
            }

            # What was carried over at once after the switch.
            type TenantManagerTenantMoveRound {
                startedOn: DateTime!
                finishedOn: DateTime!
                # A kind without changes is left out.
                changes: [TenantManagerTenantMoveRoundChanges!]!
            }

            type TenantManagerTenantMoveConflict {
                # The kind of data.
                kind: ID!
                key: String!
                reason: String!
                field: String
                message: String!
            }

            # What was changed on both storages. The new one keeps its version.
            type TenantManagerTenantMoveConflicts {
                count: Int!
                first: [TenantManagerTenantMoveConflict!]!
            }

            type TenantManagerTenantMoveError {
                code: String!
                message: String!
            }

            type TenantManagerTenantMove {
                id: ID!
                tenantId: ID!
                # The storage the tenant is moved from. Its data stays there.
                source: ID!
                # The storage the tenant is moved to.
                target: ID!
                status: TenantManagerTenantMoveStatus!
                startedOn: DateTime!
                # When it was last started, tried again, or canceled.
                requestedOn: DateTime!
                # The tenant runs on the new storage since then.
                switchedOn: DateTime
                finishedOn: DateTime
                # The ones it got to. The last one is where it is, or where it ended.
                steps: [TenantManagerTenantMoveStep!]!
                # The kinds of data that were counted so far.
                copied: [TenantManagerTenantMoveCopied!]!
                # Set once everything is copied.
                report: TenantManagerTenantMoveReport
                # The last ones.
                rounds: [TenantManagerTenantMoveRound!]!
                # Of all rounds.
                roundCount: Int!
                conflicts: TenantManagerTenantMoveConflicts!
                error: TenantManagerTenantMoveError
            }

            type TenantManagerFollowedTenantMove {
                move: TenantManagerTenantMove!
                # The tenant's background tasks that wait until what they did on the old storage has arrived.
                waitingTasks: Int!
                # It goes on catching up at least until then. Known once the first round has started.
                catchesUpUntil: DateTime
            }

            type TenantManagerTenantMoveResponse {
                data: TenantManagerTenantMove
                error: Error
            }

            type TenantManagerFollowedTenantMoveResponse {
                data: TenantManagerFollowedTenantMove
                error: Error
            }

            type TenantManagerTenantMovesResponse {
                data: [TenantManagerTenantMove!]
                error: Error
            }

            extend type TenantManagerQuery {
                # The latest move of the tenant.
                getTenantMove(tenantId: ID!): TenantManagerFollowedTenantMoveResponse
                # The latest move of each of these tenants (100 at most). One never moved is left out.
                listTenantMoves(tenantIds: [ID!]!): TenantManagerTenantMovesResponse
            }

            extend type TenantManagerMutation {
                # Starts a move in the background. The tenant can be used all the time.
                moveTenantToStorage(tenantId: ID!, storage: ID!): TenantManagerTenantMoveResponse
                # Until the switch. The tenant stays where it is.
                cancelTenantMove(tenantId: ID!, moveId: ID!): TenantManagerTenantMoveResponse
                # After a failure. Starts a new move, or goes on with this one after the switch.
                retryTenantMove(tenantId: ID!, moveId: ID!): TenantManagerTenantMoveResponse
            }
        `);

        builder.addResolver<{ tenantId: string }>({
            path: "TenantManagerQuery.getTenantMove",
            dependencies: [GetTenantMoveUseCase],
            resolver: (getMove: GetTenantMoveUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await getMove.execute(args.tenantId);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<ListTenantMovesUseCase.Input>({
            path: "TenantManagerQuery.listTenantMoves",
            dependencies: [ListTenantMovesUseCase],
            resolver: (listMoves: ListTenantMovesUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await listMoves.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<MoveTenantToStorageUseCase.Input>({
            path: "TenantManagerMutation.moveTenantToStorage",
            dependencies: [MoveTenantToStorageUseCase],
            resolver: (moveTenant: MoveTenantToStorageUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await moveTenant.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<CancelTenantMoveUseCase.Input>({
            path: "TenantManagerMutation.cancelTenantMove",
            dependencies: [CancelTenantMoveUseCase],
            resolver: (cancelMove: CancelTenantMoveUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await cancelMove.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<RetryTenantMoveUseCase.Input>({
            path: "TenantManagerMutation.retryTenantMove",
            dependencies: [RetryTenantMoveUseCase],
            resolver: (retryMove: RetryTenantMoveUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await retryMove.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        return builder;
    }
}

export const TenantMovesSchema = GraphQLSchemaFactory.createImplementation({
    implementation: TenantMovesSchemaImpl,
    dependencies: []
});
