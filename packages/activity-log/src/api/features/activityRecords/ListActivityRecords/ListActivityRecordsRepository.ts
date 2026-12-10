import { Result } from "@webiny/feature/api";
import { CmsWhereMapper } from "@webiny/api-headless-cms";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import type { CmsEntryListWhere } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { ACTIVITY_RECORD_MODEL_ID } from "~/api/domain/ActivityRecordModel.js";
import { ActivityRecordReadError } from "~/api/domain/ActivityRecordReadError.js";
import { EntryToActivityRecordMapper } from "../EntryToActivityRecordMapper.js";
import type { ActivityRecordValues } from "../EntryToActivityRecordMapper.js";
import { RecordSequence } from "../RecordSequence.js";
import { ListActivityRecordsRepository as RepositoryAbstraction } from "./abstractions.js";

const DEFAULT_LIMIT = 50;

/**
 * Lists a target's records from the private model.
 *
 * A knowingly accepted stopgap, expected to be replaced. Its reads do not paginate at the
 * database: on the DynamoDB-only backend a list loads every entry in the model, then filters,
 * sorts and slices the page in memory, so cost tracks the size of the whole model rather than the
 * page. Nothing above `ListActivityRecordsRepository` knows that.
 *
 * Paging is keyset, never the CMS cursor. On DynamoDB that cursor is an offset, which on an
 * append-only log read newest first re-shows a row on nearly every paged read, and it means nothing
 * to another store. This repository mints its own opaque cursor from the last `RecordSequence` it
 * returned, and the next page asks for records strictly below it.
 *
 * The model is private, so access control short-circuits to allowed for every identity. Storage
 * grants no protection at all, so the read API enforces its own permission.
 */
class ListActivityRecordsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModel: GetModelUseCase.Interface,
        private readonly whereMapper: CmsWhereMapper.Interface,
        private readonly listLatestEntries: ListLatestEntriesUseCase.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params) {
        try {
            const modelResult = await this.getModel.execute(ACTIVITY_RECORD_MODEL_ID);

            if (modelResult.isFail()) {
                return Result.fail(new ActivityRecordReadError(modelResult.error));
            }

            const model = modelResult.value;
            const where = this.whereFor(params, model);

            const result = await this.listLatestEntries.execute<ActivityRecordValues>(model, {
                where,
                /*
                 * A model field sorts as `values_<fieldId>_<ORDER>`. A bare field id only matches
                 * top-level meta fields, and anything else throws.
                 */
                sort: ["values_sequence_DESC"],
                limit: params.limit ?? DEFAULT_LIMIT
            });

            if (result.isFail()) {
                return Result.fail(new ActivityRecordReadError(result.error));
            }

            const { entries, meta } = result.value;
            const records = entries.map(entry => EntryToActivityRecordMapper.toRecord(entry));

            /*
             * `hasMoreItems` is computed after the keyset filter has excluded everything already
             * seen, so it answers "is there another page" correctly. A cursor is returned only
             * then: the DynamoDB backend emits one regardless, which would cost a full model read
             * per empty page for a caller that follows it.
             */
            const last = entries.at(-1);
            let cursor: string | null = null;

            if (meta.hasMoreItems && last) {
                cursor = RecordSequence.of(last.values.sequence).toCursor();
            }

            return Result.ok({ records, cursor, hasMore: meta.hasMoreItems });
        } catch (error) {
            return Result.fail(new ActivityRecordReadError(error as Error));
        }
    }

    /*
     * Model fields are filtered under `where.values`, not at the top level, so the flat filter goes
     * through `CmsWhereMapper` with the model's own fields. Keys at the top level would match
     * nothing and fail silently.
     */
    private whereFor(
        params: RepositoryAbstraction.Params,
        model: CmsModel
    ): CmsEntryListWhere | undefined {
        const input: Record<string, string> = {
            targetType: params.target.type,
            targetId: params.target.id
        };

        if (params.revision) {
            input.revision = params.revision;
        }

        if (params.actorId) {
            input.actorId = params.actorId;
        }

        const after = RecordSequence.fromCursor(params.cursor);

        // Strictly below the last record returned, which keeps paging stable while records arrive.
        if (after) {
            input.sequence_lt = after.value;
        }

        return this.whereMapper.map({ fields: model.fields, input });
    }
}

export const ListActivityRecordsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListActivityRecordsRepositoryImpl,
    dependencies: [GetModelUseCase, CmsWhereMapper, ListLatestEntriesUseCase]
});
