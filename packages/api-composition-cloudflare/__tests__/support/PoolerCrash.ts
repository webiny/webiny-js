import type { Knex } from "knex";

interface PgConnection {
    query(query: unknown, ...rest: unknown[]): unknown;
}

/*
 * PgBouncer reports that the database connection behind a client's connection died, and ends the
 * client's too. The socket never reports that it closed, so a later query on it gets no answer.
 */
export class PoolerCrash {
    readonly usedAfterCrash: unknown[] = [];
    private readonly crashed = new Set<PgConnection>();
    private armed = false;

    get count(): number {
        return this.crashed.size;
    }

    onNextQuery(): void {
        this.armed = true;
    }

    watch(knex: Knex): void {
        const { client } = knex;
        const open = client.acquireRawConnection;
        client.acquireRawConnection = async () => {
            const connection: PgConnection = await open.call(client);
            const query = connection.query;
            connection.query = (config, ...rest) => {
                if (this.crashed.has(connection)) {
                    this.usedAfterCrash.push(config);
                    return;
                }
                if (!this.armed) {
                    return query.call(connection, config, ...rest);
                }
                this.armed = false;
                this.crashed.add(connection);
                const answer = rest.find(arg => typeof arg === "function") as (e: Error) => void;
                const error = new Error("server conn crashed?");
                setImmediate(() => answer(Object.assign(error, { code: "08P01" })));
            };
            return connection;
        };
    }
}
