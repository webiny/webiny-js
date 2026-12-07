/** The Limit field text of a stored `limit`: the number, or empty when none is stored. */
export const limitToText = (limit: unknown): string => {
    return typeof limit === "number" ? String(limit) : "";
};
