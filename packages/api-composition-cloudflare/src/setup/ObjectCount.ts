const DEFAULT_COUNT = 3;
const MAX_COUNT = 12;

export class ObjectCount {
    static fromEnv(env: Record<string, string | undefined>): number {
        const configured = env.WEBINY_API_OBJECT_COUNT;
        if (!configured) {
            return DEFAULT_COUNT;
        }
        const count = Number(configured);
        if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) {
            throw new Error(
                `WEBINY_API_OBJECT_COUNT must be a whole number from 1 to ${MAX_COUNT}: "${configured}".`
            );
        }
        return count;
    }
}
