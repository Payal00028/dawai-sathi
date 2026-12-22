/**
 * Dawai Saathi - Households Lambda
 * CRUD for household profiles and settings.
 */

const crypto = require("crypto");
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
} = require("@aws-sdk/lib-dynamodb");

const dynamodb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});
const TABLE_NAME = process.env.HOUSEHOLDS_TABLE;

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
    const body = event.body
      ? typeof event.body === "string"
        ? JSON.parse(event.body)
        : event.body
      : {};

    // GET /households/{id}
    if (httpMethod === "GET" && pathParams.id) {
      const result = await dynamodb.send(
        new GetCommand({
          TableName: TABLE_NAME,
          Key: { householdId: pathParams.id },
        })
      );
      if (!result.Item) {
        return response(404, { error: "household not found" });
      }
      return response(200, result.Item);
    }

    // POST /households
    if (httpMethod === "POST") {
      const { name, ownerUserId, settings } = body;
      if (!name || !ownerUserId) {
        return response(400, { error: "name and ownerUserId required" });
      }
      const householdId = crypto.randomUUID();
      const now = new Date().toISOString();
      const item = {
        householdId,
        name,
        ownerUserId,
        settings: settings || {
          language: "en",
          timezone: "Asia/Kolkata",
          elderModeDefault: true,
        },
        createdAt: now,
        updatedAt: now,
      };
      await dynamodb.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
      return response(201, item);
    }

    // PUT /households/{id}
    if (httpMethod === "PUT" && pathParams.id) {
      const updateExpr = [];
      const exprAttrNames = {};
      const exprAttrValues = {};

      Object.entries(body).forEach(([key, val]) => {
        if (key === "householdId" || key === "createdAt") return;
        updateExpr.push(`#${key} = :${key}`);
        exprAttrNames[`#${key}`] = key;
        exprAttrValues[`:${key}`] = val;
      });
      updateExpr.push("#updatedAt = :updatedAt");
      exprAttrNames["#updatedAt"] = "updatedAt";
      exprAttrValues[":updatedAt"] = new Date().toISOString();

      await dynamodb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { householdId: pathParams.id },
          UpdateExpression: `SET ${updateExpr.join(", ")}`,
          ExpressionAttributeNames: exprAttrNames,
          ExpressionAttributeValues: exprAttrValues,
        })
      );
      return response(200, { message: "household updated" });
    }

    return response(405, { error: "method not allowed" });
  } catch (error) {
    console.error("Households error:", error);
    return response(500, { error: error.message });
  }
};
