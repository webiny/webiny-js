import { OpenSearchQueryBuilderOperator } from "../abstractions/OpenSearchQueryBuilderOperator.js";

class LesserThanImpl implements OpenSearchQueryBuilderOperator.Interface {
    public getOperator(): string {
        return "lt";
    }

    public apply(
        query: OpenSearchQueryBuilderOperator.Query,
        params: OpenSearchQueryBuilderOperator.Params
    ): void {
        const { value, path } = params;
        query.filter.push({
            range: {
                [path]: {
                    lt: value
                }
            }
        });
    }
}

export const LesserThan = OpenSearchQueryBuilderOperator.createImplementation({
    implementation: LesserThanImpl,
    dependencies: []
});
