export const isRecord = (value: unknown): value is Record<string, unknown> => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};

export const readString = (input: Record<string, unknown>, key: string): string => {
    const value = input[key];
    if (typeof value !== "string" || !value) {
        throw new Error(`"${key}" is required.`);
    }
    return value;
};

export const readIndex = (input: Record<string, unknown>, key: string): number => {
    const value = input[key];
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
        throw new Error(`"${key}" must be a whole number, 0 or more.`);
    }
    return value;
};
