/**
 * Dawai Saathi - Confirm Medicine Lambda
 *
 * User confirms (or corrects) extracted fields on the confirm screen.
 * Once confirmed, the medicine moves from pending_review -> confirmed
 * and dose reminders are scheduled via EventBridge Scheduler.
 */

const crypto = require("crypto");
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
} = require("@aws-sdk/lib-dynamodb");
const { SchedulerClient, CreateScheduleCommand } = require("@aws-sdk/client-scheduler");

const dynamodb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});
const scheduler = new SchedulerClient({});

const TABLE_NAME = process.env.MEDICINES_TABLE;
const DOSES_TABLE = process.env.DOSES_TABLE;
const SCHEDULER_ROLE_ARN = process.env.SCHEDULER_ROLE_ARN;
const SNS_TOPIC_ARN = process.env.SNS_TOPIC_ARN;

const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "OPTIONS, GET, POST, PUT, DELETE",
};

function response(statusCode, body) {
  return { statusCode, headers: CORS_HEADERS, body: JSON.stringify(body) };
}

function toSchedulerAtExpression(date) {
  // EventBridge Scheduler at() requires yyyy-mm-ddThh:mm:ss without milliseconds or trailing Z
  return `at(${date.toISOString().slice(0, 19)})`;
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

    const medicineId = pathParams.id || body.medicineId;
    const userId = body.userId || "caregiver";

    // Accept either nested confirmedFields or direct fields on the body
    const allowedFields = [
      "name",
      "brandName",
      "strength",
      "dosageForm",
      "activeIngredients",
      "frequency",
      "timesOfDay",
      "duration",
      "instructions",
      "memberId",
    ];
    let confirmedFields = body.confirmedFields;
    if (!confirmedFields) {
      confirmedFields = {};
      for (const key of allowedFields) {
        if (body[key] !== undefined) {
          confirmedFields[key] = body[key];
        }
      }
    }

    if (!medicineId) {
      return response(400, { error: "missing medicineId" });
    }

    // 1. Get existing medicine
    const getResult = await dynamodb.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { medicineId },
      })
    );

    if (!getResult.Item) {
      return response(404, { error: "medicine not found" });
    }

    const medicine = getResult.Item;

    // 2. Apply confirmed fields (user can correct any field)
    const now = new Date().toISOString();
    const updated = {
      ...medicine,
      ...confirmedFields,
      status: "confirmed",
      confirmedBy: userId,
      confirmedAt: now,
    };

    // Recompute flags: if user confirmed a low/medium field, bump to high
    const flags = { ...(updated.fieldFlags || {}) };
    Object.keys(confirmedFields || {}).forEach((field) => {
      if (flags[field] === "low" || flags[field] === "medium") {
        flags[field] = "high";
      }
    });
    updated.fieldFlags = flags;

    // 3. Save updated medicine
    await dynamodb.send(new PutCommand({ TableName: TABLE_NAME, Item: updated }));

    // 4. Create dose reminders from timesOfDay
    const timesOfDay = Array.isArray(updated.timesOfDay) ? updated.timesOfDay : [];
    const createdDoses = [];
    const scheduleErrors = [];

    for (const timeStr of timesOfDay) {
      const parts = String(timeStr).split(":").map(Number);
      if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
        continue;
      }
      const [hours, minutes] = parts;
      const doseId = crypto.randomUUID();
      // Interpret entered time as LOCAL time, then convert to UTC for storage
      const scheduledDate = new Date();
      scheduledDate.setHours(hours, minutes, 0, 0);
      if (scheduledDate <= new Date()) {
        scheduledDate.setDate(scheduledDate.getDate() + 1);
      }

      const doseItem = {
        doseId,
        medicineId,
        medicineName: updated.name || null,
        strength: updated.strength || null,
        memberId: updated.memberId,
        householdId: updated.householdId,
        scheduledTime: scheduledDate.toISOString(),
        status: "scheduled",
        notificationChannel: "email",
        createdAt: now,
      };

      await dynamodb.send(new PutCommand({ TableName: DOSES_TABLE, Item: doseItem }));

      // 5. Create EventBridge Scheduler reminder
      if (SCHEDULER_ROLE_ARN && SNS_TOPIC_ARN) {
        try {
          await scheduler.send(
            new CreateScheduleCommand({
              Name: `dose-reminder-${doseId}`,
              ScheduleExpression: toSchedulerAtExpression(scheduledDate),
              FlexibleTimeWindow: { Mode: "OFF" },
              Target: {
                Arn: SNS_TOPIC_ARN,
                RoleArn: SCHEDULER_ROLE_ARN,
                Input: JSON.stringify({
                  doseId,
                  memberId: updated.memberId,
                  medicineName: updated.name,
                  strength: updated.strength,
                  time: timeStr,
                  message: `Time to take ${updated.name || "medicine"} ${updated.strength || ""} at ${timeStr}`.trim(),
                }),
              },
            })
          );
        } catch (schedErr) {
          console.error("Scheduler error for dose", doseId, schedErr);
          scheduleErrors.push({ doseId, error: schedErr.message });
        }
      }

      createdDoses.push(doseItem);
    }

    return response(200, {
      medicineId,
      status: "confirmed",
      dosesScheduled: createdDoses.length,
      doses: createdDoses,
      ...(scheduleErrors.length > 0 ? { scheduleErrors } : {}),
      message: "Medicine confirmed and reminders scheduled.",
    });
  } catch (error) {
    console.error("Confirm error:", error);
    return response(500, { error: error.message });
  }
};
