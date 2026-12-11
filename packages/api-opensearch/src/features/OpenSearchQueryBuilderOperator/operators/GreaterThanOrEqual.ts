import { OpenSearchQueryBuilderOperator } from "../abstractions/OpenSearchQueryBuilderOperator.js";

class GreaterThanOrEqualImpl implements OpenSearchQueryBuilderOperator.Interface {
    public getOperator(): string {
        return "gte";
    }

    public apply(
        query: OpenSearchQueryBuilderOperator.Query,
        params: OpenSearchQueryBuilderOperator.Params
    ): void {
        const { value, path } = params;
        query.filter.push({
            range: {
                [path]: {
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
