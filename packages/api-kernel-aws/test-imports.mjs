// Quick test to verify exports work correctly.
// Core.
import { createFunction } from "./src/index.js";
import { Container } from "./src/index.js";
import { Abstraction } from "./src/index.js";

// Handlers.
import { ApiGatewayInputHandler } from "./src/index.js";
import { DynamoDBInputHandler } from "./src/index.js";
import { EventBridgeInputHandler } from "./src/index.js";
import { RawInputHandler } from "./src/index.js";
import { S3InputHandler } from "./src/index.js";
import { SnsInputHandler } from "./src/index.js";
import { SqsInputHandler } from "./src/index.js";

// Qualifiers.
import { ApiGatewayEventQualifier } from "./src/index.js";
import { DynamoDBEventQualifier } from "./src/index.js";
import { EventBridgeEventQualifier } from "./src/index.js";
import { S3EventQualifier } from "./src/index.js";
import { SnsEventQualifier } from "./src/index.js";
import { SqsEventQualifier } from "./src/index.js";

// Qualifier implementations.
import { apiGatewayEventQualifier } from "./src/index.js";
import { dynamoDBEventQualifier } from "./src/index.js";
import { eventBridgeEventQualifier } from "./src/index.js";
import { s3EventQualifier } from "./src/index.js";
import { snsEventQualifier } from "./src/index.js";
import { sqsEventQualifier } from "./src/index.js";

// Core AWS Lambda.
import { AwsLambdaContext } from "./src/index.js";
import { AwsLambdaEvent } from "./src/index.js";

console.log("✅ All imports successful!");
console.log("✅ Core:", { createFunction, Container, Abstraction });
console.log("✅ Handlers:", {
  ApiGatewayInputHandler,
  DynamoDBInputHandler,
  EventBridgeInputHandler,
  RawInputHandler,
  S3InputHandler,
  SnsInputHandler,
  SqsInputHandler
});
console.log("✅ Qualifiers:", {
  ApiGatewayEventQualifier,
  DynamoDBEventQualifier,
  EventBridgeEventQualifier,
  S3EventQualifier,
  SnsEventQualifier,
  SqsEventQualifier
});
console.log("✅ Qualifier implementations:", {
  apiGatewayEventQualifier,
  dynamoDBEventQualifier,
  eventBridgeEventQualifier,
  s3EventQualifier,
  snsEventQualifier,
  sqsEventQualifier
});
console.log("✅ AWS Lambda:", { AwsLambdaContext, AwsLambdaEvent });
