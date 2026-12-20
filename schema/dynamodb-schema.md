# DynamoDB Schema — Dawai Saathi

Multi-table design (MVP-friendly). All timestamps ISO-8601 UTC. IDs are UUIDs.

---

## Table: Households

| Attribute | Type | Key | Notes |
|---|---|---|---|
| `householdId` | String | PK | UUID |
| `name` | String | | Display name, e.g. "Sharma Family" |
| `ownerUserId` | String | | Cognito `sub` of creator |
| `createdAt` | String | | ISO timestamp |
| `updatedAt` | String | | ISO timestamp |
| `settings` | Map | | `{ language: "en"\|"hi", timezone, elderModeDefault: bool }` |

**Access patterns**
- Get household by ID (PK)
- Create household

---

## Table: Members

| Attribute | Type | Key | Notes |
|---|---|---|---|
| `memberId` | String | PK | UUID |
| `householdId` | String | GSI1-PK | Query members in a household |
| `name` | String | | |
| `age` | Number | | |
| `role` | String | | `child` \| `adult` \| `elder` |
| `language` | String | | `en` \| `hi` |
| `avatarS3Key` | String | | Optional |
| `elderMode` | Bool | | Large text + Polly read-aloud |
| `createdAt` | String | | ISO timestamp |

**GSI1:** `householdId` → `memberId`  
**Access patterns**
- Get members by household (GSI1)
- Get member by ID (PK)

---

## Table: Medicines

| Attribute | Type | Key | Notes |
|---|---|---|---|
| `medicineId` | String | PK | UUID |
| `memberId` | String | GSI1-PK | Medicines for a member |
| `householdId` | String | GSI2-PK | All medicines in a household |
| `name` | String | | Extracted medicine name |
| `brandName` | String | | |
| `strength` | String | | e.g. "500 mg", "125 mg/5 ml" |
| `dosageForm` | String | | tablet, syrup, capsule |
| `activeIngredients` | List<String> | | Printed ingredients only |
| `frequency` | String | | e.g. "twice daily" |
| `timesOfDay` | List<String> | | e.g. ["08:00", "20:00"] |
| `duration` | String | | e.g. "5 days", "ongoing" |
| `instructions` | String | | e.g. "after food" |
| `imageS3Key` | String | | Original photo |
| `textractRawText` | String | | Raw Textract output |
| `bedrockExtraction` | Map | | Structured output from Bedrock |
| `confidenceScores` | Map<String,Number> | | Per-field 0.0–1.0 |
| `fieldFlags` | Map<String,String> | | `high` \| `medium` \| `low` |
| `status` | String | | `pending_review` \| `confirmed` \| `rejected` |
| `confirmedBy` | String | | UserId who confirmed |
| `confirmedAt` | String | | ISO timestamp |
| `createdAt` | String | | ISO timestamp |

**GSI1:** `memberId` → `medicineId`  
**GSI2:** `householdId` → `medicineId`  
**Access patterns**
- Get medicines by member (GSI1)
- Get all medicines by household (GSI2)
- Get medicine by ID (PK)
- Update status/confidence after confirm screen

---

## Table: Doses

| Attribute | Type | Key | Notes |
|---|---|---|---|
| `doseId` | String | PK | UUID |
| `scheduledTime` | String | SK | ISO timestamp, enables time-based queries |
| `medicineId` | String | GSI1-PK | Doses for a medicine |
| `memberId` | String | GSI2-PK | All doses for a member |
| `status` | String | GSI3-PK | `scheduled` \| `taken` \| `missed` \| `skipped` |
| `householdId` | String | | For household-level escalation |
| `takenAt` | String | | When user confirmed taken |
| `reminderSentAt` | String | | When SNS reminder was sent |
| `escalatedAt` | String | | When Step Functions escalated |
| `notificationChannel` | String | | `email` \| `sms` (mocked) |
| `createdAt` | String | | ISO timestamp |

**GSI1:** `medicineId` → `scheduledTime`  
**GSI2:** `memberId` → `scheduledTime`  
**GSI3:** `status` → `scheduledTime` — query missed/pending doses for escalation  
**Access patterns**
- Create dose reminders (EventBridge Scheduler target writes here)
- Query upcoming doses by member/time
- Query missed doses by status (GSI3) for escalation
- Mark dose as taken/missed

---

## Table: Alerts

| Attribute | Type | Key | Notes |
|---|---|---|---|
| `alertId` | String | PK | UUID |
| `memberId` | String | GSI1-PK | Alerts for a member |
| `householdId` | String | GSI2-PK | All household alerts |
| `doseId` | String | | Related dose (if missed-dose alert) |
| `type` | String | | `missed_dose` \| `duplicate_ingredient` \| `low_confidence` \| `ocr_failure` |
| `message` | String | | User-facing alert text |
| `channel` | String | | `email` \| `sns` |
| `status` | String | GSI3-PK | `sent` \| `acknowledged` \| `resolved` |
| `createdAt` | String | SK | ISO timestamp |
| `resolvedAt` | String | | When caregiver acknowledged |

**GSI1:** `memberId` → `createdAt`  
**GSI2:** `householdId` → `createdAt`  
**GSI3:** `status` → `createdAt` — query unresolved alerts  
**Access patterns**
- Create alert on missed dose / duplicate flag
- List unresolved alerts for caregiver
- Mark alert as acknowledged/resolved

---

## Example: confidence-flag shape on a Medicine item

```json
{
  "medicineId": "med-123",
  "memberId": "mem-7",
  "name": "Paracetamol",
  "strength": "500 mg",
  "activeIngredients": ["Paracetamol"],
  "frequency": "twice daily",
  "timesOfDay": ["08:00", "20:00"],
  "confidenceScores": {
    "name": 0.94,
    "strength": 0.88,
    "activeIngredients": 0.91,
    "frequency": 0.62,
    "timesOfDay": 0.41
  },
  "fieldFlags": {
    "name": "high",
    "strength": "high",
    "activeIngredients": "high",
    "frequency": "medium",
    "timesOfDay": "low"
  },
  "status": "pending_review",
  "needsHumanReview": true
}
```

`timesOfDay` is `low` → highlighted on the confirm screen. User must confirm before the medicine is scheduled.
