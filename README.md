# Dawai Saathi — A Family Medicine Manager

> "Dawai" = medicine (Hindi). "Saathi" = companion.

## The problem

In cold and flu season, one household can have:
- a child's syrup
- a parent's BP tablets
- a grandparent's six daily medicines

…all with different timings. Existing reminder apps mostly expect manual entry. Dawai Saathi turns a photo of a strip or prescription into a clear, per-family-member schedule, with confidence flags and missed-dose escalation.

## Demo one-liner

A mother scans a child's syrup and a grandfather's tablets. The app flags one uncertain dose for confirmation. The grandfather misses a dose and his daughter gets the alert. Polly reads the schedule aloud in Hindi.

## What's built (MVP)

| Layer | Tech |
|---|---|
| Frontend | React + Amplify UI |
| Auth | Amazon Cognito |
| API | API Gateway + Lambda |
| Storage | S3 (photos), DynamoDB (data) |
| OCR | Amazon Textract |
| Extraction | Amazon Bedrock (with confidence flags) |
| Reminders | EventBridge Scheduler + SNS |
| Escalation | AWS Step Functions |
| Read-aloud | Amazon Polly (Hindi/English) |
| Deploy | AWS CDK |

## Files created

```
dawai-sathi/
├── PROJECT_DECISION.md          # GO decision, guardrails, 2.5-day plan
├── schema/
│   └── dynamodb-schema.md       # 5-table DynamoDB design + confidence flags
├── prompts/
│   └── bedrock-extraction-prompt.txt   # Textract→Bedrock prompt
├── backend/
│   ├── package.json
│   ├── graphql/schema.graphql   # AppSync schema (Household, Member, Medicine, Dose, Alert)
│   ├── functions/
│   │   ├── extract-medicine/index.js     # Textract + Bedrock extraction
│   │   ├── confirm-medicine/index.js     # Human confirm + dose scheduling
│   │   ├── check-duplicate/index.js      # Ingredient overlap string match
│   │   └── polly-read-aloud/index.js     # Elder mode read-aloud
├── infrastructure/
│   ├── cdk.json
│   ├── index.js                 # CDK stack (S3, SNS, DynamoDB, Lambda, IAM)
│   └── package.json
├── frontend/
│   └── package.json             # React + Amplify
└── README.md
```

## Safety guardrails (non-negotiable)

1. **Not medical advice** — visible banner on every screen.
2. **Never suggest doses** — the AI never invents a strength or timing.
3. **Duplicate check is string match only** — printed ingredients. Wording: "Possible overlap — ask a pharmacist."
4. **Human confirm required** — uncertain fields flagged, user must confirm before scheduling.
5. **Privacy** — per-household access, encryption at rest, demo data marked simulated.

## Next steps

1. **Verify AWS access** — confirm Textract and Bedrock model access in your account.
2. **Test OCR** — run Textract on 5–6 real medicine strips today. If quality is poor, fall back to manual entry.
3. **Deploy** — `cdk bootstrap` then `cdk deploy` in `infrastructure/`.
4. **Wire frontend** — connect React to the deployed API Gateway endpoints.
5. **Build UI screens** — household/member profiles, photo upload, confirm screen, schedule, elder mode (Polly), missed-dose alerts.

## 2.5-day build plan

- **Fri evening**: Scaffold, Cognito, household + member data model
- **Sat**: Scan pipeline, confirm screen, reminders, escalation workflow
- **Sun**: Polly, duplicate flag, polish. Freeze by early afternoon, record demo, write README
