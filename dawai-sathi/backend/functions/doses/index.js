/**
 * Dawai Saathi - Doses Lambda
 * CRUD + mark-taken for scheduled medicine doses.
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
const DOSES_TABLE = process.env.DOSES_TABLE;

const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "OPTIONS, GET, POST, PUT, DELETE",
};

function response(statusCode, body) {
  return { statusCode, headers: CORS_HEADERS, body: JSON.stringify(body) };
}

async function findDoseById(doseId) {
  const result = await dynamodb.send(
    new QueryCommand({
      TableName: DOSES_TABLE,
      KeyConditionExpression: "doseId = :id",
      ExpressionAttributeValues: { ":id": doseId },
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

    // GET /doses/{id}
    if (httpMethod === "GET" && pathParams.id) {
      let item = null;
      if (queryParams.scheduledTime) {
        const result = await dynamodb.send(
          new GetCommand({
            TableName: DOSES_TABLE,
            Key: { doseId: pathParams.id, scheduledTime: queryParams.scheduledTime },
          })
        );
        item = result.Item || null;
      } else {
        item = await findDoseById(pathParams.id);
      }
      if (!item) {
        return response(404, { error: "dose not found" });
      }
      return response(200, item);
    }

    // GET /doses?memberId=xxx&householdId=xxx&status=scheduled
    if (httpMethod === "GET") {
      const memberId = queryParams.memberId || body.memberId;
      const householdId = queryParams.householdId || body.householdId;
      const status = queryParams.status || body.status;

      if (memberId && status) {
        const result = await dynamodb.send(
          new QueryCommand({
            TableName: DOSES_TABLE,
            IndexName: "byStatus",
            KeyConditionExpression: "#st = :s",
            FilterExpression: "memberId = :m",
            ExpressionAttributeNames: { "#st": "status" },
            ExpressionAttributeValues: { ":s": status, ":m": memberId },
          })
        );
        return response(200, { items: result.Items || [] });
      }

      if (memberId) {
        const result = await dynamodb.send(
          new QueryCommand({
            TableName: DOSES_TABLE,
            IndexName: "byMember",
            KeyConditionExpression: "memberId = :m",
            ExpressionAttributeValues: { ":m": memberId },
          })
        );
        return response(200, { items: result.Items || [] });
      }

      if (householdId) {
        const params = {
          TableName: DOSES_TABLE,
          IndexName: "byHousehold",
          KeyConditionExpression: "householdId = :h",
          ExpressionAttributeValues: { ":h": householdId },
        };
        if (status) {
          params.ExpressionAttributeNames = { "#st": "status" };
          params.FilterExpression = "#st = :s";
          params.ExpressionAttributeValues[":s"] = status;
        }
        const result = await dynamodb.send(new QueryCommand(params));
        return response(200, { items: result.Items || [] });
      }

      if (status) {
        const result = await dynamodb.send(
          new QueryCommand({
            TableName: DOSES_TABLE,
            IndexName: "byStatus",
            KeyConditionExpression: "#st = :s",
            ExpressionAttributeNames: { "#st": "status" },
            ExpressionAttributeValues: { ":s": status },
          })
        );
        return response(200, { items: result.Items || [] });
      }

      return response(400, { error: "memberId, householdId, or status required" });
    }

    // POST /doses/{id}/taken
    if (httpMethod === "POST" && pathParams.id && path.includes("/taken")) {
      let scheduledTime = body.scheduledTime;
      if (!scheduledTime) {
        const existing = await findDoseById(pathParams.id);
        if (!existing) {
          return response(404, { error: "dose not found" });
        }
        scheduledTime = existing.scheduledTime;
      }
      const now = body.takenAt || new Date().toISOString();

      await dynamodb.send(
        new UpdateCommand({
          TableName: DOSES_TABLE,
          Key: { doseId: pathParams.id, scheduledTime },
          UpdateExpression: "SET #st = :st, takenAt = :t",
          ExpressionAttributeNames: { "#st": "status" },
          ExpressionAttributeValues: {
            ":st": "taken",
            ":t": now,
          },
        })
      );

      return response(200, {
        doseId: pathParams.id,
        scheduledTime,
        status: "taken",
        takenAt: now,
      });
    }

    // POST /doses
    if (httpMethod === "POST") {
      const {
        medicineId,
        memberId,
        householdId,
        scheduledTime,
        medicineName,
        strength,
        status = "scheduled",
        notificationChannel = "email",
      } = body;
      if (!medicineId || !memberId || !scheduledTime) {
        return response(400, {
          error: "medicineId, memberId, scheduledTime required",
        });
      }
      const doseId = crypto.randomUUID();
      const now = new Date().toISOString();
      const item = {
        doseId,
        medicineId,
        memberId,
        householdId: householdId || "",
        medicineName: medicineName || null,
        strength: strength || null,
        scheduledTime,
        status,
        notificationChannel,
        createdAt: now,
      };
      await dynamodb.send(new PutCommand({ TableName: DOSES_TABLE, Item: item }));
      return response(201, item);
    }

    return response(405, { error: "method not allowed" });
  } catch (error) {
    console.error("Doses error:", error);
    return response(500, { error: error.message });
  }
};
