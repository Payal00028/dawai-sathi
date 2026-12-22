/**
 * Dawai Saathi - Members Lambda
 * CRUD for family member profiles.
 */

const crypto = require("crypto");
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
  DeleteCommand,
  QueryCommand,
} = require("@aws-sdk/lib-dynamodb");

const dynamodb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});
const TABLE_NAME = process.env.MEMBERS_TABLE;

const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "OPTIONS, GET, POST, PUT, DELETE",
};

function response(statusCode, body) {
  return { statusCode, headers: CORS_HEADERS, body: JSON.stringify(body) };
}

exports.handler = async (event) => {
  try {
    const httpMethod = event.httpMethod || event.requestContext?.http?.method;
    if (httpMethod === "OPTIONS") {
      return response(200, {});
    }

    const pathParams = event.pathParameters || {};
    const queryParams = event.queryStringParameters || {};
    const body = event.body
      ? typeof event.body === "string"
        ? JSON.parse(event.body)
        : event.body
      : {};

    // GET /members/{id}
    if (httpMethod === "GET" && pathParams.id) {
      const result = await dynamodb.send(
        new GetCommand({
          TableName: TABLE_NAME,
          Key: { memberId: pathParams.id },
        })
      );
      if (!result.Item) {
        return response(404, { error: "member not found" });
      }
      return response(200, result.Item);
    }

    // GET /members?householdId=xxx
    if (httpMethod === "GET") {
      const householdId = queryParams.householdId || body.householdId;
      if (!householdId) {
        return response(400, { error: "householdId required" });
      }
      const result = await dynamodb.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          IndexName: "byHousehold",
          KeyConditionExpression: "householdId = :h",
          ExpressionAttributeValues: { ":h": householdId },
        })
      );
      return response(200, { items: result.Items || [] });
    }

    // POST /members
    if (httpMethod === "POST") {
      const { householdId, name, age, role, language, phone, elderMode } = body;
      if (!householdId || !name) {
        return response(400, { error: "householdId and name required" });
      }
      const memberId = crypto.randomUUID();
      const now = new Date().toISOString();
      const item = {
        memberId,
        householdId,
        name,
        age: age !== undefined && age !== null && age !== "" ? parseInt(age, 10) : null,
        role: role || "adult",
        language: language || "en",
        phone: phone || null,
        elderMode: Boolean(elderMode),
        createdAt: now,
      };
      await dynamodb.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
      return response(201, item);
    }

    // PUT /members/{id}
    if (httpMethod === "PUT" && pathParams.id) {
      const updateExpr = [];
      const exprAttrNames = {};
      const exprAttrValues = {};

      Object.entries(body).forEach(([key, val]) => {
        if (key === "memberId" || key === "householdId" || key === "createdAt") return;
        updateExpr.push(`#${key} = :${key}`);
        exprAttrNames[`#${key}`] = key;
        exprAttrValues[`:${key}`] = val;
      });

      if (updateExpr.length === 0) {
        return response(400, { error: "nothing to update" });
      }

      await dynamodb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { memberId: pathParams.id },
          UpdateExpression: `SET ${updateExpr.join(", ")}`,
          ExpressionAttributeNames: exprAttrNames,
          ExpressionAttributeValues: exprAttrValues,
        })
      );
      return response(200, { message: "member updated" });
    }

    // DELETE /members/{id}
    if (httpMethod === "DELETE" && pathParams.id) {
      await dynamodb.send(
        new DeleteCommand({
          TableName: TABLE_NAME,
          Key: { memberId: pathParams.id },
        })
      );
      return response(200, { message: "member deleted" });
    }

    return response(405, { error: "method not allowed" });
  } catch (error) {
    console.error("Members error:", error);
    return response(500, { error: error.message });
  }
};
