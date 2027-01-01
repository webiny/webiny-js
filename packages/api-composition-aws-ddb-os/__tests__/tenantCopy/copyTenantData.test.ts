import { describeDataCopyContract } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/describeDataCopyContract.js";
import { startCopyBackend } from "./startCopyBackend.js";

describeDataCopyContract("DynamoDB + OpenSearch to Postgres", startCopyBackend);
