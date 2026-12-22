const {
  App, Stack, StackProps, CfnOutput, Duration, RemovalPolicy,
} = require("aws-cdk-lib");
const { Function, Runtime, Code } = require("aws-cdk-lib/aws-lambda");
const {
  Table, AttributeType, BillingMode, TableEncryption,
} = require("aws-cdk-lib/aws-dynamodb");
const {
  Bucket, BucketEncryption, BlockPublicAccess, EventType,
} = require("aws-cdk-lib/aws-s3");
const { Topic } = require("aws-cdk-lib/aws-sns");
const { LambdaSubscription } = require("aws-cdk-lib/aws-sns-subscriptions");
const {
  Role, ServicePrincipal, ManagedPolicy, PolicyStatement, Effect,
} = require("aws-cdk-lib/aws-iam");
const { StateMachine } = require("aws-cdk-lib/aws-stepfunctions");
const { LambdaInvoke } = require("aws-cdk-lib/aws-stepfunctions-tasks");
const {
  RestApi, LambdaIntegration, AuthorizationType,
} = require("aws-cdk-lib/aws-apigateway");
const {
  UserPool, UserPoolClient,
} = require("aws-cdk-lib/aws-cognito");
const { LambdaDestination } = require("aws-cdk-lib/aws-s3-notifications");

class DawaiSaathiStack extends Stack {
  constructor(scope, id, props) {
    super(scope, id, props);

    // ============================================================
    // S3 Bucket for medicine photos
    // ============================================================
    const photosBucket = new Bucket(this, "MedicinePhotosBucket", {
      bucketName: `dawai-sathi-photos-${this.account}`,
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    // ============================================================
    // S3 Bucket for preprocessed medicine photos
    // ============================================================
    const processedPhotosBucket = new Bucket(this, "ProcessedPhotosBucket", {
      bucketName: `dawai-sathi-photos-processed-${this.account}`,
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    // ============================================================
    // SNS Topic for reminders (email / mocked SMS)
    // ============================================================
    const remindersTopic = new Topic(this, "RemindersTopic", {
      topicName: "dawai-sathi-reminders",
    });

    // ============================================================
    // Cognito User Pool (auth)
    // ============================================================
    const userPool = new UserPool(this, "DawaiSaathiUserPool", {
      userPoolName: "dawai-sathi-users",
      selfSignUpEnabled: true,
      autoVerify: { email: true },
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const userPoolClient = new UserPoolClient(this, "DawaiSaathiUserPoolClient", {
      userPool,
      authFlows: { userPassword: true, userSrp: true },
    });

    // ============================================================
    // DynamoDB Tables
    // ============================================================
    const householdsTable = new Table(this, "HouseholdsTable", {
      tableName: "dawai-sathi-households",
      partitionKey: { name: "householdId", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      encryption: TableEncryption.DEFAULT,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const membersTable = new Table(this, "MembersTable", {
      tableName: "dawai-sathi-members",
      partitionKey: { name: "memberId", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      encryption: TableEncryption.DEFAULT,
      removalPolicy: RemovalPolicy.DESTROY,
    });
    membersTable.addGlobalSecondaryIndex({
      indexName: "byHousehold",
      partitionKey: { name: "householdId", type: AttributeType.STRING },
    });
    membersTable.addGlobalSecondaryIndex({
      indexName: "byEmail",
      partitionKey: { name: "email", type: AttributeType.STRING },
    });

    const medicinesTable = new Table(this, "MedicinesTable", {
      tableName: "dawai-sathi-medicines",
      partitionKey: { name: "medicineId", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      encryption: TableEncryption.DEFAULT,
      removalPolicy: RemovalPolicy.DESTROY,
    });
    medicinesTable.addGlobalSecondaryIndex({
      indexName: "byMember",
      partitionKey: { name: "memberId", type: AttributeType.STRING },
    });
    medicinesTable.addGlobalSecondaryIndex({
      indexName: "byHousehold",
      partitionKey: { name: "householdId", type: AttributeType.STRING },
    });

    const dosesTable = new Table(this, "DosesTable", {
      tableName: "dawai-sathi-doses",
      partitionKey: { name: "doseId", type: AttributeType.STRING },
      sortKey: { name: "scheduledTime", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      encryption: TableEncryption.DEFAULT,
      removalPolicy: RemovalPolicy.DESTROY,
    });
    dosesTable.addGlobalSecondaryIndex({
      indexName: "byMedicine",
      partitionKey: { name: "medicineId", type: AttributeType.STRING },
    });
    dosesTable.addGlobalSecondaryIndex({
      indexName: "byMember",
      partitionKey: { name: "memberId", type: AttributeType.STRING },
    });
    dosesTable.addGlobalSecondaryIndex({
      indexName: "byHousehold",
      partitionKey: { name: "householdId", type: AttributeType.STRING },
    });
    dosesTable.addGlobalSecondaryIndex({
      indexName: "byStatus",
      partitionKey: { name: "status", type: AttributeType.STRING },
      sortKey: { name: "scheduledTime", type: AttributeType.STRING },
    });

    const alertsTable = new Table(this, "AlertsTable", {
      tableName: "dawai-sathi-alerts",
      partitionKey: { name: "alertId", type: AttributeType.STRING },
      sortKey: { name: "createdAt", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      encryption: TableEncryption.DEFAULT,
      removalPolicy: RemovalPolicy.DESTROY,
    });
    alertsTable.addGlobalSecondaryIndex({
      indexName: "byMember",
      partitionKey: { name: "memberId", type: AttributeType.STRING },
    });
    alertsTable.addGlobalSecondaryIndex({
      indexName: "byHousehold",
      partitionKey: { name: "householdId", type: AttributeType.STRING },
    });
    alertsTable.addGlobalSecondaryIndex({
      indexName: "byStatus",
      partitionKey: { name: "status", type: AttributeType.STRING },
    });

    // ============================================================
    // IAM Role for Lambda functions
    // ============================================================
    const lambdaRole = new Role(this, "LambdaExecutionRole", {
      roleName: "dawai-sathi-lambda-role",
      assumedBy: new ServicePrincipal("lambda.amazonaws.com"),
      managedPolicies: [
        ManagedPolicy.fromAwsManagedPolicyName("service-role/AWSLambdaBasicExecutionRole"),
      ],
    });

    lambdaRole.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: [
          "dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem",
          "dynamodb:DeleteItem", "dynamodb:Scan", "dynamodb:Query",
        ],
        resources: [
          householdsTable.tableArn, membersTable.tableArn, medicinesTable.tableArn,
          dosesTable.tableArn, alertsTable.tableArn,
          `${householdsTable.tableArn}/index/*`, `${membersTable.tableArn}/index/*`,
          `${medicinesTable.tableArn}/index/*`, `${dosesTable.tableArn}/index/*`,
          `${alertsTable.tableArn}/index/*`,
        ],
      })
    );

    lambdaRole.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ["s3:GetObject", "s3:PutObject"],
        resources: [`${photosBucket.bucketArn}/*`],
      })
    );

    lambdaRole.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ["bedrock:InvokeModel"],
        resources: ["*"],
      })
    );

    lambdaRole.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ["polly:SynthesizeSpeech"],
        resources: ["*"],
      })
    );

    lambdaRole.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ["sns:Publish"],
        resources: [remindersTopic.topicArn],
      })
    );

    lambdaRole.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ["scheduler:CreateSchedule"],
        resources: [`arn:aws:scheduler:${this.region}:${this.account}:schedule/default/dose-reminder-*`],
      })
    );

    // ============================================================
    // IAM Role for EventBridge Scheduler (invokes SNS)
    // ============================================================
    const schedulerRole = new Role(this, "SchedulerRole", {
      roleName: "dawai-sathi-scheduler-role",
      assumedBy: new ServicePrincipal("scheduler.amazonaws.com"),
    });
    schedulerRole.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ["sns:Publish"],
        resources: [remindersTopic.topicArn],
      })
    );

    lambdaRole.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ["iam:PassRole"],
        resources: [schedulerRole.roleArn],
      })
    );

    // ============================================================
    // Lambda Functions
    // ============================================================
    const commonLambdaProps = {
      runtime: Runtime.NODEJS_24_X,
      handler: "index.handler",
      timeout: Duration.seconds(30),
      memorySize: 512,
      role: lambdaRole,
    };

    // extract-medicine (S3-triggered + API Gateway direct extract)
    const extractMedicineFn = new Function(this, "ExtractMedicineFn", {
      ...commonLambdaProps,
      functionName: "dawai-sathi-extract-medicine",
      code: Code.fromAsset("../backend/functions/extract-medicine"),
      environment: {
        MEDICINES_TABLE: medicinesTable.tableName,
        PHOTOS_BUCKET: photosBucket.bucketName,
        PROCESSED_PHOTOS_BUCKET: processedPhotosBucket.bucketName,
        GEMINI_API_KEY: process.env.GEMINI_API_KEY,
        GEMINI_MODEL: "gemini-2.0-flash-exp",
      },
    });
    photosBucket.grantRead(extractMedicineFn);
    processedPhotosBucket.grantReadWrite(extractMedicineFn);

    // confirm-medicine
    const confirmMedicineFn = new Function(this, "ConfirmMedicineFn", {
      ...commonLambdaProps,
      functionName: "dawai-sathi-confirm-medicine",
      code: Code.fromAsset("../backend/functions/confirm-medicine"),
      environment: {
        MEDICINES_TABLE: medicinesTable.tableName,
        DOSES_TABLE: dosesTable.tableName,
        SNS_TOPIC_ARN: remindersTopic.topicArn,
        SCHEDULER_ROLE_ARN: schedulerRole.roleArn,
      },
    });

    // check-duplicate
    const checkDuplicateFn = new Function(this, "CheckDuplicateFn", {
      ...commonLambdaProps,
      functionName: "dawai-sathi-check-duplicate",
      code: Code.fromAsset("../backend/functions/check-duplicate"),
      timeout: Duration.seconds(15),
      environment: {
        MEDICINES_TABLE: medicinesTable.tableName,
      },
    });

    // polly-read-aloud
    const pollyReadAloudFn = new Function(this, "PollyReadAloudFn", {
      ...commonLambdaProps,
      functionName: "dawai-sathi-polly-read-aloud",
      code: Code.fromAsset("../backend/functions/polly-read-aloud"),
      environment: {
        DOSES_TABLE: dosesTable.tableName,
        AUDIO_BUCKET: photosBucket.bucketName,
      },
    });

    // members
    const membersFn = new Function(this, "MembersFn", {
      ...commonLambdaProps,
      functionName: "dawai-sathi-members",
      code: Code.fromAsset("../backend/functions/members"),
      environment: {
        MEMBERS_TABLE: membersTable.tableName,
      },
    });

    // medicines
    const medicinesFn = new Function(this, "MedicinesFn", {
      ...commonLambdaProps,
      functionName: "dawai-sathi-medicines",
      code: Code.fromAsset("../backend/functions/medicines"),
      environment: {
        MEDICINES_TABLE: medicinesTable.tableName,
      },
    });

    // doses
    const dosesFn = new Function(this, "DosesFn", {
      ...commonLambdaProps,
      functionName: "dawai-sathi-doses",
      code: Code.fromAsset("../backend/functions/doses"),
      environment: {
        DOSES_TABLE: dosesTable.tableName,
        MEDICINES_TABLE: medicinesTable.tableName,
        ALERTS_TABLE: alertsTable.tableName,
        SNS_TOPIC_ARN: remindersTopic.topicArn,
      },
    });

    // alerts
    const alertsFn = new Function(this, "AlertsFn", {
      ...commonLambdaProps,
      functionName: "dawai-sathi-alerts",
      code: Code.fromAsset("../backend/functions/alerts"),
      environment: {
        ALERTS_TABLE: alertsTable.tableName,
      },
    });

    // households
    const householdsFn = new Function(this, "HouseholdsFn", {
      ...commonLambdaProps,
      functionName: "dawai-sathi-households",
      code: Code.fromAsset("../backend/functions/households"),
      environment: {
        HOUSEHOLDS_TABLE: householdsTable.tableName,
      },
    });

    // reset (clears all household data across tables)
    const resetFn = new Function(this, "ResetFn", {
      ...commonLambdaProps,
      functionName: "dawai-sathi-reset",
      code: Code.fromAsset("../backend/functions/reset"),
      environment: {
        MEDICINES_TABLE: medicinesTable.tableName,
        DOSES_TABLE: dosesTable.tableName,
        MEMBERS_TABLE: membersTable.tableName,
        ALERTS_TABLE: alertsTable.tableName,
        HOUSEHOLDS_TABLE: householdsTable.tableName,
      },
    });

    // auth
    const authFn = new Function(this, "AuthFn", {
      ...commonLambdaProps,
      functionName: "dawai-sathi-auth",
      code: Code.fromAsset("../backend/functions/auth"),
      environment: {
        HOUSEHOLDS_TABLE: householdsTable.tableName,
        MEMBERS_TABLE: membersTable.tableName,
      },
    });

    // ============================================================
    // Step Functions: Missed-Dose Escalation State Machine
    // ============================================================
    // Simple escalation: Lambda invokes SNS to notify caregiver
    const escalateToCaregiver = new LambdaInvoke(this, "EscalateToCaregiver", {
      lambdaFunction: confirmMedicineFn,
      outputPath: "$.Payload",
    });

    const escalationDefinition = escalateToCaregiver; // placeholder; can be extended

    const escalationStateMachine = new StateMachine(this, "MissedDoseEscalation", {
      stateMachineName: "dawai-sathi-missed-dose-escalation",
      definition: escalationDefinition,
    });

    // ============================================================
    // S3 Event Notification: trigger extract-medicine on photo upload
    // ============================================================
    photosBucket.addEventNotification(
      EventType.OBJECT_CREATED,
      new LambdaDestination(extractMedicineFn)
    );

    // ============================================================
    // API Gateway REST API
    // ============================================================
    const api = new RestApi(this, "DawaiSaathiApi", {
      restApiName: "dawai-sathi-api",
      description: "Dawai Saathi - Family Medicine Manager API",
      defaultCorsPreflightOptions: {
        allowOrigins: ["*"],
        allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allowHeaders: ["Content-Type", "Authorization"],
      },
    });

    const lambdaIntegration = (fn) => new LambdaIntegration(fn, {
      proxy: true,
    });

    // Helper to add a route (API is open; auth handled at frontend demo layer)
    const addRoute = (method, path, fn) => {
      const resource = api.root.resourceForPath(path);
      const integration = lambdaIntegration(fn);
      resource.addMethod(method, integration);
    };

    // Members routes
    addRoute("GET", "/members", membersFn);
    addRoute("POST", "/members", membersFn);
    addRoute("GET", "/members/{id}", membersFn);
    addRoute("PUT", "/members/{id}", membersFn);
    addRoute("DELETE", "/members/{id}", membersFn);

    // Medicines routes
    addRoute("GET", "/medicines", medicinesFn);
    addRoute("POST", "/medicines", medicinesFn);
    addRoute("GET", "/medicines/{id}", medicinesFn);
    addRoute("PUT", "/medicines/{id}", medicinesFn);
    addRoute("DELETE", "/medicines/{id}", medicinesFn);

    // Direct extract medicine endpoint (accepts base64 image JSON)
    addRoute("POST", "/medicines/extract", extractMedicineFn);

    // Direct extract medicine endpoint from OCR text (no image)
    addRoute("POST", "/medicines/extract-text", extractMedicineFn);

    // Confirm medicine (special: confirm-medicine Lambda)
    addRoute("POST", "/medicines/{id}/confirm", confirmMedicineFn);

    // Duplicate check
    addRoute("POST", "/medicines/check-duplicate", checkDuplicateFn);

    // Doses routes
    addRoute("GET", "/doses", dosesFn);
    addRoute("POST", "/doses", dosesFn);
    addRoute("GET", "/doses/{id}", dosesFn);
    addRoute("POST", "/doses/{id}/taken", dosesFn);

    // Alerts routes
    addRoute("GET", "/alerts", alertsFn);
    addRoute("POST", "/alerts", alertsFn);
    addRoute("POST", "/alerts/{id}/acknowledge", alertsFn);
    addRoute("POST", "/alerts/{id}/resolve", alertsFn);

    // Polly read-aloud
    addRoute("POST", "/polly/read-aloud", pollyReadAloudFn);

    // Households routes
    addRoute("GET", "/households/{id}", householdsFn);
    addRoute("POST", "/households", householdsFn);
    addRoute("PUT", "/households/{id}", householdsFn);

    // Reset all data for a household
    addRoute("POST", "/reset", resetFn);

    // Auth routes
    addRoute("POST", "/auth/register", authFn);
    addRoute("POST", "/auth/login", authFn);
    addRoute("POST", "/auth/logout", authFn);
    addRoute("GET", "/auth/me", authFn);

    // ============================================================
    // Outputs
    // ============================================================
    new CfnOutput(this, "ApiUrl", { value: api.url });
    new CfnOutput(this, "UserPoolId", { value: userPool.userPoolId });
    new CfnOutput(this, "UserPoolClientId", { value: userPoolClient.userPoolClientId });
    new CfnOutput(this, "PhotosBucketName", { value: photosBucket.bucketName });
    new CfnOutput(this, "ProcessedPhotosBucketName", { value: processedPhotosBucket.bucketName });
    new CfnOutput(this, "RemindersTopicArn", { value: remindersTopic.topicArn });
    new CfnOutput(this, "SchedulerRoleArn", { value: schedulerRole.roleArn });
    new CfnOutput(this, "EscalationStateMachineArn", { value: escalationStateMachine.stateMachineArn });
    new CfnOutput(this, "MedicinesTableName", { value: medicinesTable.tableName });
    new CfnOutput(this, "ExtractMedicineFunctionName", { value: extractMedicineFn.functionName });
    new CfnOutput(this, "ConfirmMedicineFunctionName", { value: confirmMedicineFn.functionName });
    new CfnOutput(this, "CheckDuplicateFunctionName", { value: checkDuplicateFn.functionName });
    new CfnOutput(this, "PollyReadAloudFunctionName", { value: pollyReadAloudFn.functionName });
    new CfnOutput(this, "MembersFunctionName", { value: membersFn.functionName });
    new CfnOutput(this, "MedicinesFunctionName", { value: medicinesFn.functionName });
    new CfnOutput(this, "DosesFunctionName", { value: dosesFn.functionName });
    new CfnOutput(this, "AlertsFunctionName", { value: alertsFn.functionName });
    new CfnOutput(this, "HouseholdsFunctionName", { value: householdsFn.functionName });
    new CfnOutput(this, "ResetFunctionName", { value: resetFn.functionName });
    new CfnOutput(this, "AuthFunctionName", { value: authFn.functionName });
  }
}

const app = new App();
new DawaiSaathiStack(app, "DawaiSaathiStack", {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },
});
