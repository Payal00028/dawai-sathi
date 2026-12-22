/**
 * Dawai Saathi - Alerts Lambda
 * CRUD for alerts (missed dose, duplicate ingredient, low confidence).
 */

const crypto = require("crypto");
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
  QueryCommand,
} = require("@aws-sdk/lib-dynamodb");

const dynamodb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});
const TABLE_NAME = process.env.ALERTS_TABLE;

const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "OPTIONS, GET, POST, PUT, DELETE",
};

function response(statusCode, body) {
  return { statusCode, headers: CORS_HEADERS, body: JSON.stringify(body) };
}

async function findAlertById(alertId) {
  const result = await dynamodb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: "alertId = :id",
      ExpressionAttributeValues: { ":id": alertId },
      ScanIndexForward: false,
      Limit: 1,
    })
  );
  return result.Items && result.Items.length > 0 ? result.Items[0] : null;
}

exports.handler = async (event) => {
  try {
    const httpMethod = event.httpMethod || event.requestContext?.http?.method;
    if (httpMethod === "OPTIONS") {
      return response(200, {});
    }

    const path = event.path || event.requestContext?.http?.path || "";
    const pathParams = event.pathParameters || {};
    const queryParams = event.queryStringParameters || {};
    const body = event.body
      ? typeof event.body === "string"
        ? JSON.parse(event.body)
        : event.body
      : {};

    // GET /alerts/{id}
    if (httpMethod === "GET" && pathParams.id) {
      let item = null;
      if (queryParams.createdAt) {
        const result = await dynamodb.send(
          new GetCommand({
            TableName: TABLE_NAME,
            Key: { alertId: pathParams.id, createdAt: queryParams.createdAt },
          })
        );
        item = result.Item || null;
      } else {
        item = await findAlertById(pathParams.id);
      }
      if (!item) {
        return response(404, { error: "alert not found" });
      }
      return response(200, item);
    }

    // GET /alerts?memberId=xxx&householdId=xxx&status=sent
    if (httpMethod === "GET") {
      const memberId = queryParams.memberId || body.memberId;
      const householdId = queryParams.householdId || body.householdId;
      const status = queryParams.status || body.status;

      let IndexName;
      let KeyConditionExpression;
      const ExpressionAttributeValues = {};
      let ExpressionAttributeNames;
      let FilterExpression;

      if (memberId) {
        IndexName = "byMember";
        KeyConditionExpression = "memberId = :m";
        ExpressionAttributeValues[":m"] = memberId;
        if (status) {
          ExpressionAttributeNames = { "#st": "status" };
          FilterExpression = "#st = :s";
          ExpressionAttributeValues[":s"] = status;
        }
      } else if (householdId) {
        IndexName = "byHousehold";
        KeyConditionExpression = "householdId = :h";
        ExpressionAttributeValues[":h"] = householdId;
        if (status) {
          ExpressionAttributeNames = { "#st": "status" };
          FilterExpression = "#st = :s";
          ExpressionAttributeValues[":s"] = status;
        }
      } else if (status) {
        IndexName = "byStatus";
        ExpressionAttributeNames = { "#st": "status" };
        KeyConditionExpression = "#st = :s";
        ExpressionAttributeValues[":s"] = status;
      } else {
        return response(400, { error: "memberId, householdId, or status required" });
      }

      const result = await dynamodb.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          IndexName,
          KeyConditionExpression,
          ExpressionAttributeValues,
          ...(ExpressionAttributeNames ? { ExpressionAttributeNames } : {}),
          ...(FilterExpression ? { FilterExpression } : {}),
          ScanIndexForward: false,
        })
      );
      return response(200, { items: result.Items || [] });
    }

    // POST /alerts/{id}/acknowledge
    if (httpMethod === "POST" && pathParams.id && path.includes("/acknowledge")) {
      let createdAt = body.createdAt;
      if (!createdAt) {
        const existing = await findAlertById(pathParams.id);
        if (!existing) {
          return response(404, { error: "alert not found" });
        }
        createdAt = existing.createdAt;
      }
      await dynamodb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { alertId: pathParams.id, createdAt },
          UpdateExpression: "SET #st = :st",
          ExpressionAttributeNames: { "#st": "status" },
          ExpressionAttributeValues: { ":st": "acknowledged" },
        })
      );
      return response(200, { alertId: pathParams.id, createdAt, status: "acknowledged" });
    }

    // POST /alerts/{id}/resolve
    if (httpMethod === "POST" && pathParams.id && path.includes("/resolve")) {
      let createdAt = body.createdAt;
      if (!createdAt) {
        const existing = await findAlertById(pathParams.id);
        if (!existing) {
          return response(404, { error: "alert not found" });
        }
        createdAt = existing.createdAt;
      }
      const now = new Date().toISOString();
      await dynamodb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { alertId: pathParams.id, createdAt },
          UpdateExpression: "SET #st = :st, resolvedAt = :r",
          ExpressionAttributeNames: { "#st": "status" },
          ExpressionAttributeValues: {
            ":st": "resolved",
            ":r": now,
          },
        })
      );
      return response(200, {
        alertId: pathParams.id,
        createdAt,
        status: "resolved",
        resolvedAt: now,
      });
    }

    // POST /alerts
    if (httpMethod === "POST") {
      const { memberId, householdId, doseId, type, message, channel } = body;
      if (!memberId || !householdId || !type || !message) {
        return response(400, {
          error: "memberId, householdId, type, message required",
        });
      }
      const alertId = crypto.randomUUID();
      const now = new Date().toISOString();
      const item = {
        alertId,
        memberId,
        householdId,
        doseId: doseId || null,
        type,
        message,
        channel: channel || "sns",
        status: "sent",
        createdAt: now,
      };
      await dynamodb.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
      return response(201, item);
    }

    return response(405, { error: "method not allowed" });
  } catch (error) {
    console.error("Alerts error:", error);
    return response(500, { error: error.message });
  }
};
