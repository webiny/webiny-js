import { OpenSearchQueryBuilderOperator } from "../abstractions/OpenSearchQueryBuilderOperator.js";
import { rangePath } from "./rangePath.js";

class GreaterThanOrEqualImpl implements OpenSearchQueryBuilderOperator.Interface {
    public getOperator(): string {
        return "gte";
    }

    public apply(
        query: OpenSearchQueryBuilderOperator.Query,
        params: OpenSearchQueryBuilderOperator.Params
    ): void {
        const { value } = params;
        query.filter.push({
            range: {
                [rangePath(params)]: {
                    gte: value
                }
            }
        });
    }
}

export const GreaterThanOrEqual = OpenSearchQueryBuilderOperator.createImplementation({
    implementation: GreaterThanOrEqualImpl,
    dependencies: []
});
