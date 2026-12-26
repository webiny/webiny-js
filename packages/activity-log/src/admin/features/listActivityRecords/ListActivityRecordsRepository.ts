import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { TimelineRecord } from "~/admin/domain/TimelineRecord.js";
import { ListActivityRecordsGateway } from "./abstractions.js";
import { ListActivityRecordsRepository as RepositoryAbstraction } from "./abstractions.js";

class ListActivityRecordsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: ListActivityRecordsGateway.Interface) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        let page: ListActivityRecordsGateway.Output;
        try {
            page = await this.gateway.execute(params);
        } catch (error) {
            // Keeps the API's code, so `error.is("ActivityLog/Timeline/NotAuthorized")` works above.
            return Result.fail(DomainError.from(error));
        }

        const records = page.records.map(dto => TimelineRecord.create(dto));

        return Result.ok({
            records,
            cursor: page.cursor,
            hasMore: page.hasMore
        });
    }
}

export const ListActivityRecordsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListActivityRecordsRepositoryImpl,
    dependencies: [ListActivityRecordsGateway]
});
