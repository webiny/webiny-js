import { describeCmsCopyContract } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/describeCmsCopyContract.js";
import { startCopyBackend } from "./startCopyBackend.js";

describeCmsCopyContract("DynamoDB + OpenSearch to Postgres", startCopyBackend);
