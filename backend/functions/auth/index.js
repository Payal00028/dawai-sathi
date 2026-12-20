/**
 * Dawai Saathi - Auth Lambda
 * Handles user registration, login, logout, and session.
 * Uses DynamoDB for user/household records. Cognito user pool exists in CDK stack.
 */

const crypto = require("crypto");
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
  GetCommand,
} = require("@aws-sdk/lib-dynamodb");

const dynamodb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

const HOUSEHOLDS_TABLE = process.env.HOUSEHOLDS_TABLE;
const MEMBERS_TABLE = process.env.MEMBERS_TABLE;

const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "OPTIONS, POST, GET",
};

function response(statusCode, body) {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(body),
  };
}

exports.handler = async (event) => {
  try {
    const httpMethod = event.httpMethod || event.requestContext?.http?.method;
    if (httpMethod === "OPTIONS") {
      return response(200, {});
    }

    const path = event.path || event.requestContext?.http?.path || "";
    const body = event.body
      ? typeof event.body === "string"
        ? JSON.parse(event.body)
        : event.body
      : {};

    const now = new Date().toISOString();

    // POST /auth/register
    if (httpMethod === "POST" && path.endsWith("/auth/register")) {
      const { email, password, name } = body;
      if (!email || !password || !name) {
        return response(400, { error: "email, password, and name required" });
      }

      const normalizedEmail = email.trim().toLowerCase();

      const existing = await dynamodb.send(
        new QueryCommand({
          TableName: MEMBERS_TABLE,
          IndexName: "byEmail",
          KeyConditionExpression: "email = :e",
          ExpressionAttributeValues: { ":e": normalizedEmail },
        })
      );
      if (existing.Items && existing.Items.length > 0) {
        return response(409, { error: "user already exists" });
      }

      const householdId = crypto.randomUUID();
      const householdItem = {
        householdId,
        name: name + "'s Family",
        ownerUserId: normalizedEmail,
        settings: {
          language: "en",
          timezone: "Asia/Kolkata",
          elderModeDefault: true,
        },
        createdAt: now,
        updatedAt: now,
      };
      await dynamodb.send(
        new PutCommand({ TableName: HOUSEHOLDS_TABLE, Item: householdItem })
      );

      const familyMembers = body.familyMembers || [];
      const userType = body.userType || 'household';
      const createdMembers = [];

      // Create the main user (first member)
      const mainMember = familyMembers.find((m) => m.relationship === "self") || familyMembers[0] || {};
      const memberId = crypto.randomUUID();
      const memberItem = {
        memberId,
        householdId,
        email: normalizedEmail,
        name: mainMember.name || name,
        age: mainMember.age || null,
        role: userType === 'household' ? (mainMember.role || "adult") : (userType === 'doctor' ? "doctor" : "nurse"),
        relationship: userType === 'household' ? (mainMember.relationship || "self") : "self",
        userType: userType,
        password: password,
        language: "en",
        elderMode: false,
        createdAt: now,
      };
      await dynamodb.send(
        new PutCommand({ TableName: MEMBERS_TABLE, Item: memberItem })
      );
      createdMembers.push({ ...memberItem, id: memberId });

      // Create additional family members (only for household type)
      if (userType === 'household') {
        for (const fm of familyMembers) {
          if (fm.relationship === "self") continue;
          if (!fm.name) continue;
          const fmId = crypto.randomUUID();
          const fmItem = {
            memberId: fmId,
            householdId,
            email: null,
            name: fm.name,
            age: fm.age || null,
            role: fm.role || "adult",
            relationship: fm.relationship || "other",
            userType: 'household',
            language: "en",
            elderMode: fm.role === "elder",
            createdAt: now,
          };
          await dynamodb.send(
            new PutCommand({ TableName: MEMBERS_TABLE, Item: fmItem })
          );
          createdMembers.push({ ...fmItem, id: fmId });
        }
      }

      return response(201, {
        userId: memberId,
        householdId,
        email,
        name,
        userType: userType,
        token: "auth-token-" + crypto.randomUUID(),
        household: { ...householdItem, id: householdId },
        members: createdMembers,
        memberIds: createdMembers.map((m) => m.id),
        message: "Account created successfully",
      });
    }

    // POST /auth/login
    if (httpMethod === "POST" && path.endsWith("/auth/login")) {
      const { email, password } = body;
      if (!email || !password) {
        return response(400, { error: "email and password required" });
      }

      const normalizedEmail = email.trim().toLowerCase();

      const memberResult = await dynamodb.send(
        new QueryCommand({
          TableName: MEMBERS_TABLE,
          IndexName: "byEmail",
          KeyConditionExpression: "email = :e",
          ExpressionAttributeValues: { ":e": normalizedEmail },
        })
      );

      if (!memberResult.Items || memberResult.Items.length === 0) {
        return response(401, { error: "Account not found. Please create an account first." });
      }

      const member = fromDynamoDB(memberResult.Items[0]);

      // Check password
      if (member.password !== password) {
        return response(401, { error: "Invalid password. Please try again." });
      }

      const householdResult = await dynamodb.send(
        new GetCommand({
          TableName: HOUSEHOLDS_TABLE,
          Key: { householdId: member.householdId },
        })
      );
      const household = householdResult.Item
        ? { ...householdResult.Item, id: householdResult.Item.householdId }
        : { id: member.householdId, householdId: member.householdId, name: email + "'s Family" };

      return response(200, {
        userId: member.memberId,
        email: member.email,
        name: member.name,
        userType: member.userType || 'household',
        householdId: member.householdId,
        token: "auth-token-" + crypto.randomUUID(),
        household,
        message: "Login successful",
      });
    }

    // POST /auth/logout
    if (httpMethod === "POST" && path.endsWith("/auth/logout")) {
      return response(200, { message: "logged out" });
    }

    // GET /auth/me
    if (httpMethod === "GET" && path.endsWith("/auth/me")) {
      const authHeader =
        event.headers?.Authorization || event.headers?.authorization;
      if (!authHeader) {
        return response(401, { error: "no token" });
      }
      return response(200, {
        userId: "user-me",
        email: "user@example.com",
        name: "User",
        householdId: "household-demo-1",
      });
    }

    return response(404, { error: "route not found" });
  } catch (error) {
    console.error("Auth error:", error);
    return response(500, { error: error.message || "internal error" });
  }
};
