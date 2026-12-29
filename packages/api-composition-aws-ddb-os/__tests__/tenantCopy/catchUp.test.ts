import { describeCatchUpContract } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/describeCatchUpContract.js";
import { startCopyBackend } from "./startCopyBackend.js";

describeCatchUpContract("DynamoDB + OpenSearch to Postgres", startCopyBackend);
