import { BaseError } from "@webiny/feature/api";

type InvalidWhereConditionErrorData = {
    where: Record<string, any>;
};

export class InvalidWhereConditionError extends BaseError<InvalidWhereConditionErrorData> {
    override readonly code = "Cms/Entry/InvalidWhereCondition" as const;

    public constructor(message: string, where: Record<string, any>) {
        super({
            message,
            data: { where }
        });
    }
}
