import { OpenSearchQueryBuilderOperator } from "../abstractions/OpenSearchQueryBuilderOperator.js";
import { rangePath } from "./rangePath.js";

class GreaterThanImpl implements OpenSearchQueryBuilderOperator.Interface {
    public getOperator(): string {
        return "gt";
    }

    public apply(
        query: OpenSearchQueryBuilderOperator.Query,
        params: OpenSearchQueryBuilderOperator.Params
    ): void {
        const { value } = params;
        query.filter.push({
            range: {
                [rangePath(params)]: {
                    gt: value
                }
            }
        });
    }
}

export const GreaterThan = OpenSearchQueryBuilderOperator.createImplementation({
    implementation: GreaterThanImpl,
    dependencies: []
});
