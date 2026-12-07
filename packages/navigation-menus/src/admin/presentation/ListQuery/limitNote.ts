const DEFAULT_LIMIT = 10;

/** The Limit field note: "Default 10, up to <maxLimit>" (without a known maximum, "Default 10"). */
export const limitNote = (maxLimit: number): string => {
    if (maxLimit <= 0) {
        return `Default ${DEFAULT_LIMIT}`;
    }
    return `Default ${DEFAULT_LIMIT}, up to ${maxLimit}`;
};
