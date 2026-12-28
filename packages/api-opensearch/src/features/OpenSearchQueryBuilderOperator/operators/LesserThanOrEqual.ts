import { OpenSearchQueryBuilderOperator } from "../abstractions/OpenSearchQueryBuilderOperator.js";
import { rangePath } from "./rangePath.js";

class LesserThanOrEqualImpl implements OpenSearchQueryBuilderOperator.Interface {
    public getOperator(): string {
        return "lte";
    }

    public apply(
        query: OpenSearchQueryBuilderOperator.Query,
        params: OpenSearchQueryBuilderOperator.Params
    ): void {
        const { value } = params;
        query.filter.push({
            range: {
                [rangePath(params)]: {
                    lte: value
                }
            }
        });
    }
}

export const LesserThanOrEqual = OpenSearchQueryBuilderOperator.createImplementation({
    implementation: LesserThanOrEqualImpl,
    dependencies: []
});
