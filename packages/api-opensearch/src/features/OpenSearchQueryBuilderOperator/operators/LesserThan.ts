import { OpenSearchQueryBuilderOperator } from "../abstractions/OpenSearchQueryBuilderOperator.js";
import { rangePath } from "./rangePath.js";

class LesserThanImpl implements OpenSearchQueryBuilderOperator.Interface {
    public getOperator(): string {
        return "lt";
    }

    public apply(
        query: OpenSearchQueryBuilderOperator.Query,
        params: OpenSearchQueryBuilderOperator.Params
    ): void {
        const { value } = params;
        query.filter.push({
            range: {
                [rangePath(params)]: {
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
