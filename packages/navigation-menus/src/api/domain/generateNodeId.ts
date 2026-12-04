import { randomBytes } from "crypto";

export const generateNodeId = (): string => {
    return randomBytes(16).toString("hex");
};
