import { createTestConfig } from "../../testing";

// No storage preset: the tests render configs and Pulumi apps in memory, without PlanetScale or AWS.
export default async () => {
    return createTestConfig({ path: import.meta.dirname });
};
