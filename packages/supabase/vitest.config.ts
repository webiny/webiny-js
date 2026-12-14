import { createTestConfig } from "../../testing";

// No storage preset: the tests render configs and Pulumi apps in memory. The live Supabase tests
// (`__tests__/live`) connect to a real project, and only when their settings are given.
export default async () => {
    return createTestConfig({ path: import.meta.dirname });
};
