import { OpenSearchQueryBuilderOperator } from "../abstractions/OpenSearchQueryBuilderOperator.js";

class GreaterThanImpl implements OpenSearchQueryBuilderOperator.Interface {
    public getOperator(): string {
        return "gt";
    }

    public apply(
        query: OpenSearchQueryBuilderOperator.Query,
        params: OpenSearchQueryBuilderOperator.Params
    ): void {
        const { value, path } = params;
        query.filter.push({
            range: {
                [path]: {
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
