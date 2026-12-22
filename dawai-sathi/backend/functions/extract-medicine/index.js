/**
 * Dawai Saathi - Extract Medicine Lambda
 *
 * Triggered either by:
 * 1. S3 OBJECT_CREATED after uploading a medicine strip/prescription photo.
 * 2. API Gateway POST /medicines/extract with base64 JSON payload.
 *
 * Calls Google Gemini Vision for image-to-structured-extraction in a single call.
 * Never guesses a dose.
 */

const crypto = require("crypto");
const {
  S3Client,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} = require("@aws-sdk/client-s3");
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, PutCommand } = require("@aws-sdk/lib-dynamodb");

const s3 = new S3Client({});
const dynamodb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

const TABLE_NAME = process.env.MEDICINES_TABLE;
const PHOTOS_BUCKET = process.env.PHOTOS_BUCKET;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash-exp";

const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "OPTIONS, GET, POST, PUT, DELETE",
};

function response(statusCode, body) {
  return { statusCode, headers: CORS_HEADERS, body: JSON.stringify(body) };
}

const GEMINI_EXTRACTION_PROMPT = `
You are a medical text extraction assistant for Dawai Saathi, a family medicine manager.
Your job: read a medicine strip or prescription image and extract structured medicine details.

You are NOT a doctor. You must:
- Never recommend a dose.
- Never judge whether a combination is safe or unsafe.
- Never invent a strength, timing, or ingredient that is not clearly visible.
- Output valid JSON only (no markdown fences, no extra prose).

Output schema (JSON only):
{
  "medicine": {
    "medicineName": string | null,
    "brandName": string | null,
    "strength": string | null,
    "dosageForm": string | null,
    "activeIngredients": string[],
    "frequency": string | null,
    "timesOfDay": string[],
    "duration": string | null,
    "instructions": string | null,
    "prescribedBy": string | null
  },
  "confidence": {
    "medicineName": 0.0-1.0,
    "strength": 0.0-1.0,
    "activeIngredients": 0.0-1.0,
    "frequency": 0.0-1.0,
    "timesOfDay": 0.0-1.0,
    "overall": 0.0-1.0
  },
  "flags": {
    "medicineName": "high" | "medium" | "low",
    "strength": "high" | "medium" | "low",
    "activeIngredients": "high" | "medium" | "low",
    "frequency": "high" | "medium" | "low",
    "timesOfDay": "high" | "medium" | "low"
  },
  "needsHumanReview": boolean,
  "uncertainFields": string[],
  "notes": string
};

Rules:
1. If a field is not clearly visible, set it to null (or empty array) and mark its confidence "low".
2. needsHumanReview = true if any field is "low" OR overall < 0.70.
3. uncertainFields = list of field names with "low" confidence.
4. timesOfDay should only be populated when times are explicitly printed. Do not infer times from frequency alone.
5. activeIngredients should list only what is printed on the strip/prescription.
6. Append a safety note in "notes" if image quality is poor.
`;

function parseExtractionJson(rawText) {
  const trimmed = String(rawText || "").trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  return JSON.parse(unfenced);
}

async function callGeminiVision(imageBuffer) {
  const base64Image = imageBuffer.toString("base64");

  const geminiResponse = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: GEMINI_EXTRACTION_PROMPT },
            {
              inlineData: {
                mimeType: "image/jpeg",
                data: base64Image,
              },
            },
          ],
        }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 1000,
        },
      }),
    }
  );

  if (!geminiResponse.ok) {
    const errorText = await geminiResponse.text();
    throw new Error(`Gemini API error: ${geminiResponse.status} ${errorText}`);
  }

  const geminiResult = await geminiResponse.json();
  const extractionText = geminiResult.candidates[0].content.parts[0].text;
  return parseExtractionJson(extractionText);
}

async function runExtractionPipeline({ imageBuffer, imageS3Key, ocrText, memberId, householdId }) {
  let extraction;

  if (ocrText) {
    // OCR text provided directly (from /medicines/extract-text) — use Bedrock-style prompt with text
    // For text-only input, we still call Gemini with the text as part of the prompt
    const base64Image = null;
    const textOnlyPrompt = GEMINI_EXTRACTION_PROMPT + "\n\nOCR TEXT:\n" + ocrText;

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: textOnlyPrompt },
            ],
          }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 1000,
          },
        }),
      }
    );

    if (!geminiResponse.ok) {
      const errorText = await geminiResponse.text();
      throw new Error(`Gemini API error: ${geminiResponse.status} ${errorText}`);
    }

    const geminiResult = await geminiResponse.json();
    const extractionText = geminiResult.candidates[0].content.parts[0].text;
    extraction = parseExtractionJson(extractionText);
  } else {
    // Image-based flow: Gemini Vision extracts directly from the image
    extraction = await callGeminiVision(imageBuffer);
  }

  // 3. Build medicine item for DynamoDB
  const medicineId = crypto.randomUUID();
  const now = new Date().toISOString();

  const medicineItem = {
    medicineId,
    memberId: memberId || "pending",
    householdId: householdId || "pending",
    name: extraction.medicine?.medicineName || null,
    brandName: extraction.medicine?.brandName || null,
    strength: extraction.medicine?.strength || null,
    dosageForm: extraction.medicine?.dosageForm || null,
    activeIngredients: extraction.medicine?.activeIngredients || [],
    frequency: extraction.medicine?.frequency || null,
    timesOfDay: extraction.medicine?.timesOfDay || [],
    duration: extraction.medicine?.duration || null,
    instructions: extraction.medicine?.instructions || null,
    prescribedBy: extraction.medicine?.prescribedBy || null,
    imageS3Key: imageS3Key || null,
    geminiExtraction: extraction,
    confidenceScores: extraction.confidence || {},
    fieldFlags: extraction.flags || {},
    status: extraction.needsHumanReview ? "pending_review" : "confirmed",
    confirmedBy: null,
    confirmedAt: null,
    createdAt: now,
  };

  await dynamodb.send(
    new PutCommand({ TableName: TABLE_NAME, Item: medicineItem })
  );

  return {
    medicineId,
    status: medicineItem.status,
    medicine: extraction.medicine || {},
    needsHumanReview: Boolean(extraction.needsHumanReview),
    uncertainFields: extraction.uncertainFields || [],
    confidence: extraction.confidence || {},
    flags: extraction.flags || {},
    notes: extraction.notes || "",
    message: extraction.needsHumanReview
      ? "Please confirm the highlighted fields before scheduling."
      : "Medicine extracted and ready for confirmation.",
  };
}

exports.handler = async (event) => {
  try {
    // Handle CORS preflight
    const httpMethod = event.httpMethod || event.requestContext?.http?.method;
    if (httpMethod === "OPTIONS") {
      return response(200, {});
    }

    // Trigger 1: S3 OBJECT_CREATED event
    if (event.Records && event.Records[0] && event.Records[0].s3) {
      const record = event.Records[0];
      const bucket = record.s3.bucket.name;
      const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, " "));

      console.log(`Processing s3://${bucket}/${key}`);

      // Ignore Polly audio outputs stored in the same bucket
      if (key.startsWith("polly/") || /\.(mp3|wav|ogg)$/i.test(key)) {
        console.log(`Skipping non-image object: ${key}`);
        return response(200, { skipped: true, reason: "audio_object", key });
      }

      const headResult = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      const metadata = headResult.Metadata || {};
      if (metadata.skipautotrigger === "true") {
        console.log(`Skipping direct-extracted upload: ${key}`);
        return response(200, { skipped: true, reason: "already_processed", key });
      }

      const imageResponse = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      const imageBytes = await imageResponse.Body.transformToByteArray();
      const memberId = metadata.memberid || "pending";
      const householdId = metadata.householdid || "pending";

      const result = await runExtractionPipeline({
        imageBuffer: Buffer.from(imageBytes),
        imageS3Key: key,
        memberId,
        householdId,
      });

      return response(200, result);
    }

    // Trigger 2: API Gateway POST /medicines/extract
    if (httpMethod === "POST") {
      const body = event.body
        ? typeof event.body === "string"
          ? JSON.parse(event.body)
          : event.body
        : {};
      const { imageBase64, ocrText, contentType = "image/jpeg", fileName, memberId, householdId } = body;

      let imageBuffer = null;
      let imageS3Key = null;

      if (imageBase64) {
        // Image-based flow
        const cleanedBase64 = String(imageBase64).replace(/^data:[^;]+;base64,/, "");
        imageBuffer = Buffer.from(cleanedBase64, "base64");

        if (PHOTOS_BUCKET) {
          const safeName = (fileName || `scan-${Date.now()}.jpg`).replace(/[^a-zA-Z0-9._-]/g, "_");
          imageS3Key = `uploads/${householdId || "pending"}/${crypto.randomUUID()}-${safeName}`;
          await s3.send(
            new PutObjectCommand({
              Bucket: PHOTOS_BUCKET,
              Key: imageS3Key,
              Body: imageBuffer,
              ContentType: contentType,
              Metadata: {
                memberid: memberId || "pending",
                householdid: householdId || "pending",
                skipautotrigger: "true",
              },
            })
          );
        }
      } else if (ocrText) {
        // OCR text-only flow (from /medicines/extract-text) — go straight to Gemini with text
      } else {
        return response(400, { error: "imageBase64 or ocrText required" });
      }

      const result = await runExtractionPipeline({
        imageBuffer,
        imageS3Key,
        ocrText,
        memberId,
        householdId,
      });

      return response(200, result);
    }

    return response(400, { error: "unsupported event type" });
  } catch (error) {
    console.error("Extraction error:", error);
    return response(500, {
      error: "extraction_failed",
      message: error.message,
      fallback: "manual_entry",
    });
  }
};
