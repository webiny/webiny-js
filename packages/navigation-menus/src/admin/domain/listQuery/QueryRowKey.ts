export class QueryRowKey {
    private static counter = 0;

    static create(): string {
        QueryRowKey.counter += 1;
        return `condition-${QueryRowKey.counter}`;
    }
}
