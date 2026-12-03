import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListAuditLogsGateway } from "./abstractions/index.js";
import { ListAuditLogsRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { listAuditLogsSchema } from "~/hooks/schema.js";
import { transformRawAuditLog } from "~/utils/transformRawAuditLog.js";

class ListAuditLogsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: ListAuditLogsGateway.Interface) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        let response: ListAuditLogsGateway.Output;
        try {
            response = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        const parsed = listAuditLogsSchema.safeParse(response.data);
        if (!parsed.success) {
            console.error(parsed.error);
            return Result.ok({
                records: [],
                meta: response.meta
            });
        }

        const records = parsed.data.map(auditLog => transformRawAuditLog({ auditLog }));

        return Result.ok({
            records,
            meta: response.meta
        });
    }
}

export const ListAuditLogsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListAuditLogsRepositoryImpl,
    dependencies: [ListAuditLogsGateway]
});
