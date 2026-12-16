import { createTestConfig } from "../../testing";

// No storage preset: the tests render configs and Pulumi apps in memory. The live Supabase tests
// are in @webiny/api-composition-aws-pg (`__tests__/supabase`), whose handler they drive.
export default async () => {
    return createTestConfig({ path: import.meta.dirname });
};
