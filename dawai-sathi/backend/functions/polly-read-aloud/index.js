/**
 * Dawai Saathi - Polly Read-Aloud Lambda (Elder Mode)
 *
 * Reads the day's schedule (or provided text) aloud using Amazon Polly.
 * Supports Hindi (hi-IN) and English (en-US).
 * Returns a base64 audio data URL so playback works with private S3 buckets.
 */

const { PollyClient, SynthesizeSpeechCommand } = require("@aws-sdk/client-polly");
const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, QueryCommand } = require("@aws-sdk/lib-dynamodb");

const polly = new PollyClient({});
const s3 = new S3Client({});
const dynamodb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const DOSES_TABLE = process.env.DOSES_TABLE;
const AUDIO_BUCKET = process.env.AUDIO_BUCKET;

const LANGUAGE_VOICE_MAP = {
  en: { VoiceId: "Joanna", LanguageCode: "en-US", Engine: "neural" },
  hi: { VoiceId: "Aditi", LanguageCode: "hi-IN", Engine: "standard" },
};

const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "OPTIONS, GET, POST, PUT, DELETE",
};

function response(statusCode, body) {
  return { statusCode, headers: CORS_HEADERS, body: JSON.stringify(body) };
}

function formatTime(isoString, language) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleTimeString(language === "hi" ? "hi-IN" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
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
    const { memberId, text, language = "en", date } = body;

    const voiceConfig = LANGUAGE_VOICE_MAP[language] || LANGUAGE_VOICE_MAP.en;
    const targetDate = date || new Date().toISOString().split("T")[0];

    let scheduleText = text ? String(text).trim() : "";
    let doseCount = 0;

    if (!scheduleText) {
      if (!memberId) {
        return response(400, { error: "text or memberId required" });
      }

      const startOfDay = new Date(`${targetDate}T00:00:00Z`).toISOString();
      const endOfDay = new Date(`${targetDate}T23:59:59.999Z`).toISOString();

      // byMember GSI only has partition key memberId; filter scheduledTime via FilterExpression
      const result = await dynamodb.send(
        new QueryCommand({
          TableName: DOSES_TABLE,
          IndexName: "byMember",
          KeyConditionExpression: "memberId = :m",
          FilterExpression: "scheduledTime BETWEEN :start AND :end",
          ExpressionAttributeValues: {
            ":m": memberId,
            ":start": startOfDay,
            ":end": endOfDay,
          },
        })
      );

      const doses = result.Items || [];
      doseCount = doses.length;

      if (doses.length === 0) {
        return response(200, {
          message: "No doses scheduled for today.",
          audioDataUrl: null,
          doseCount: 0,
          language,
        });
      }

      if (language === "hi") {
        scheduleText = `आज की दवाइयां: ${doses
          .map((d) => `${formatTime(d.scheduledTime, "hi")} पर ${d.medicineName || "दवा"}`)
          .join(", ")}.`;
      } else {
        scheduleText = `Today's schedule: ${doses
          .map((d) => `take ${d.medicineName || "medicine"} at ${formatTime(d.scheduledTime, "en")}`)
          .join(", ")}.`;
      }
    }

    // Synthesize speech with Polly (Aditi for hi-IN uses standard engine)
    const pollyResult = await polly.send(
      new SynthesizeSpeechCommand({
        Text: scheduleText,
        OutputFormat: "mp3",
        VoiceId: voiceConfig.VoiceId,
        LanguageCode: voiceConfig.LanguageCode,
        Engine: voiceConfig.Engine,
      })
    );

    const audioBytes = await pollyResult.AudioStream.transformToByteArray();
    const audioBuffer = Buffer.from(audioBytes);
    const audioDataUrl = `data:audio/mpeg;base64,${audioBuffer.toString("base64")}`;

    let audioKey = null;
    if (AUDIO_BUCKET && memberId) {
      audioKey = `polly/${memberId}/${targetDate}.mp3`;
      await s3.send(
        new PutObjectCommand({
          Bucket: AUDIO_BUCKET,
          Key: audioKey,
          Body: audioBuffer,
          ContentType: "audio/mpeg",
        })
      );
    }

    return response(200, {
      audioDataUrl,
      audioKey,
      scheduleText,
      doseCount,
      language,
      message: "Schedule read aloud generated.",
    });
  } catch (error) {
    console.error("Polly error:", error);
    return response(500, { error: error.message });
  }
};
