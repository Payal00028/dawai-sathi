/**
 * Dawai Saathi - Medicines Lambda
 * CRUD + list for medicine records (manual entry fallback + query).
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
const TABLE_NAME = process.env.MEDICINES_TABLE;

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

    // GET /medicines/{id}
    if (httpMethod === "GET" && pathParams.id) {
      const result = await dynamodb.send(
        new GetCommand({
          TableName: TABLE_NAME,
          Key: { medicineId: pathParams.id },
        })
      );
      if (!result.Item) {
        return response(404, { error: "medicine not found" });
      }
      return response(200, result.Item);
    }

    // GET /medicines?memberId=xxx or ?householdId=xxx&status=xxx
    if (httpMethod === "GET") {
      const memberId = queryParams.memberId || body.memberId;
      const householdId = queryParams.householdId || body.householdId;
      const status = queryParams.status || body.status;

      if (memberId) {
        const params = {
          TableName: TABLE_NAME,
          IndexName: "byMember",
          KeyConditionExpression: "memberId = :m",
          ExpressionAttributeValues: { ":m": memberId },
        };
        if (status) {
          params.ExpressionAttributeNames = { "#st": "status" };
          params.FilterExpression = "#st = :s";
          params.ExpressionAttributeValues[":s"] = status;
        }
        const result = await dynamodb.send(new QueryCommand(params));
        return response(200, { items: result.Items || [] });
      }

      if (householdId) {
        const params = {
          TableName: TABLE_NAME,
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

      return response(400, { error: "memberId or householdId required" });
    }

    // POST /medicines (manual entry fallback)
    if (httpMethod === "POST") {
      const {
        memberId,
        householdId,
        name,
        brandName,
        strength,
        dosageForm,
        activeIngredients,
        frequency,
        timesOfDay,
        duration,
        instructions,
        imageS3Key,
        status = "confirmed",
      } = body;
      if (!memberId || !householdId || !name) {
        return response(400, { error: "memberId, householdId, name required" });
      }
      const medicineId = crypto.randomUUID();
      const now = new Date().toISOString();
      const item = {
        medicineId,
        memberId,
        householdId,
        name,
        brandName: brandName || null,
        strength: strength || null,
        dosageForm: dosageForm || null,
        activeIngredients: activeIngredients || [],
        frequency: frequency || null,
        timesOfDay: timesOfDay || [],
        duration: duration || null,
        instructions: instructions || null,
        imageS3Key: imageS3Key || null,
        status,
        confirmedBy: null,
        confirmedAt: null,
        createdAt: now,
      };
      await dynamodb.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
      return response(201, item);
    }

    // PUT /medicines/{id}
    if (httpMethod === "PUT" && pathParams.id) {
      const updateExpr = [];
      const exprAttrNames = {};
      const exprAttrValues = {};

      Object.entries(body).forEach(([key, val]) => {
        if (
          key === "medicineId" ||
          key === "memberId" ||
          key === "householdId" ||
          key === "createdAt"
        ) {
          return;
        }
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
          Key: { medicineId: pathParams.id },
          UpdateExpression: `SET ${updateExpr.join(", ")}`,
          ExpressionAttributeNames: exprAttrNames,
          ExpressionAttributeValues: exprAttrValues,
        })
      );
      return response(200, { message: "medicine updated" });
    }

    // DELETE /medicines/{id}
    if (httpMethod === "DELETE" && pathParams.id) {
      await dynamodb.send(
        new DeleteCommand({
          TableName: TABLE_NAME,
          Key: { medicineId: pathParams.id },
        })
      );
      return response(200, { message: "medicine deleted" });
    }

    return response(405, { error: "method not allowed" });
  } catch (error) {
    console.error("Medicines error:", error);
    return response(500, { error: error.message });
  }
};
