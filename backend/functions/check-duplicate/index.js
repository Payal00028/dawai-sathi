/**
 * Dawai Saathi - Duplicate Ingredient Check Lambda
 *
 * Simple string match on printed active ingredients across all medicines
 * in a household. Not medical advice - just a flag to ask a pharmacist.
 */

const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, QueryCommand } = require("@aws-sdk/lib-dynamodb");

const dynamodb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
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

    const body = event.body
      ? typeof event.body === "string"
        ? JSON.parse(event.body)
        : event.body
      : {};
    const householdId = body.householdId;
    const ingredientsInput = body.newIngredients || body.activeIngredients;

    if (!householdId || !Array.isArray(ingredientsInput)) {
      return response(400, {
        error: "missing householdId or newIngredients/activeIngredients array",
      });
    }

    // Query all medicines in the household via GSI
    const result = await dynamodb.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        IndexName: "byHousehold",
        KeyConditionExpression: "householdId = :h",
        ExpressionAttributeValues: { ":h": householdId },
      })
    );

    const medicines = result.Items || [];

    // Simple string match on printed active ingredients
    const duplicates = [];
    const newSet = new Set(
      ingredientsInput.map((i) => String(i).toLowerCase().trim()).filter(Boolean)
    );

    for (const med of medicines) {
      const existingIngredients = (med.activeIngredients || []).map((i) =>
        String(i).toLowerCase().trim()
      );
      const overlap = existingIngredients.filter((i) => newSet.has(i));

      if (overlap.length > 0) {
        duplicates.push({
          medicineId: med.medicineId,
          medicineName: med.name,
          strength: med.strength,
          overlappingIngredients: overlap,
        });
      }
    }

    return response(200, {
      duplicatesFound: duplicates.length > 0,
      duplicates,
      message:
        duplicates.length > 0
          ? "Possible overlap — ask a pharmacist before combining."
          : "No overlapping ingredients found.",
      disclaimer:
        "This is a simple text match, not medical advice. Consult a pharmacist or doctor.",
    });
  } catch (error) {
    console.error("Duplicate check error:", error);
    return response(500, { error: error.message });
  }
};
