/* A Postgres `text[]` as one parameter. Knex expands an array into a list of parameters. */
export class PgTextArray {
    static of(values: string[]): string {
        const items = values.map(value => {
            return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
        });
        return `{${items.join(",")}}`;
    }
}
