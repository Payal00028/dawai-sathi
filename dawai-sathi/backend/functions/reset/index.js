/**
 * Dawai Saathi - Reset Lambda
 * Deletes all data for a household (medicines, doses, members, alerts)
 * and resets household settings to defaults.
 */

const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  DeleteCommand,
  UpdateCommand,
} = require("@aws-sdk/lib-dynamodb");

const dynamodb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

const MEDICINES_TABLE = process.env.MEDICINES_TABLE;
const DOSES_TABLE = process.env.DOSES_TABLE;
const MEMBERS_TABLE = process.env.MEMBERS_TABLE;
const ALERTS_TABLE = process.env.ALERTS_TABLE;
const HOUSEHOLDS_TABLE = process.env.HOUSEHOLDS_TABLE;

const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "OPTIONS, POST, DELETE",
};

function response(statusCode, body) {
  return { statusCode, headers: CORS_HEADERS, body: JSON.stringify(body) };
}

async function deleteAllByHousehold(tableName, indexName, householdId, keyNames) {
  // Query all items for this household
  const result = await dynamodb.send(
    new QueryCommand({
      TableName: tableName,
      IndexName: indexName,
      KeyConditionExpression: "householdId = :h",
      ExpressionAttributeValues: { ":h": householdId },
    })
  );

  const items = result.Items || [];
  for (const item of items) {
    const Key = {};
    for (const keyName of keyNames) {
      Key[keyName] = item[keyName];
    }
    await dynamodb.send(
      new DeleteCommand({
        TableName: tableName,
        Key,
      })
    );
  }
  return items.length;
}

exports.handler = async (event) => {
  try {
    const httpMethod = event.httpMethod || event.requestContext?.http?.method;
    if (httpMethod === "OPTIONS") {
      return response(200, {});
    }

    const body = event.body
      ? typeof event.body === "string"
        ? JSON.parse(event.body)
        : event.body
      : {};

    const householdId = body.householdId;
    if (!householdId) {
      return response(400, { error: "householdId required" });
    }

    // Delete all doses for household (partitionKey doseId, sortKey scheduledTime)
    const dosesDeleted = await deleteAllByHousehold(
      DOSES_TABLE,
      "byHousehold",
      householdId,
      ["doseId", "scheduledTime"]
    );

    // Delete all medicines for household (partitionKey medicineId)
    const medicinesDeleted = await deleteAllByHousehold(
      MEDICINES_TABLE,
      "byHousehold",
      householdId,
      ["medicineId"]
    );

    // Delete all members for household (partitionKey memberId)
    const membersDeleted = await deleteAllByHousehold(
      MEMBERS_TABLE,
      "byHousehold",
      householdId,
      ["memberId"]
    );

    // Delete all alerts for household (partitionKey alertId, sortKey createdAt)
    const alertsDeleted = await deleteAllByHousehold(
      ALERTS_TABLE,
      "byHousehold",
      householdId,
      ["alertId", "createdAt"]
    );

    // Reset household settings to defaults
    await dynamodb.send(
      new UpdateCommand({
        TableName: HOUSEHOLDS_TABLE,
        Key: { householdId },
        UpdateExpression:
          "SET #s = :s, #u = :u",
        ExpressionAttributeNames: {
          "#s": "settings",
          "#u": "updatedAt",
        },
        ExpressionAttributeValues: {
          ":s": {
            language: "en",
            timezone: "Asia/Kolkata",
            elderModeDefault: true,
            remindersEnabled: true,
            smsEnabled: false,
            emailEnabled: true,
          },
          ":u": new Date().toISOString(),
        },
      })
    );

    return response(200, {
      message: "All data reset for household",
      householdId,
      deleted: {
        doses: dosesDeleted,
        medicines: medicinesDeleted,
        members: membersDeleted,
        alerts: alertsDeleted,
      },
    });
  } catch (error) {
    console.error("Reset error:", error);
    return response(500, { error: error.message });
  }
};
