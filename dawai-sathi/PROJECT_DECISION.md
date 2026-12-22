# Dawai Saathi — Project Decision

## Decision: GO

Build Dawai Saathi: a family medicine manager that turns photos of strips/prescriptions into per-member schedules with confidence flags, reminders, and missed-dose escalation.

## Why this one

| Factor | Assessment |
|---|---|
| Real problem | Cold/flu season overlap in one household (child syrup + parent BP + grandparent meds) is genuine and common. |
| Differentiator | Scan → confirm → escalate if missed. Most reminder apps expect manual entry. |
| AWS fit | Amplify, Cognito, API Gateway, Lambda, DynamoDB, S3, Textract, Bedrock, Polly, EventBridge Scheduler, Step Functions, SNS — all map to real functions. |
| Scope | MVP is doable in ~2.5 days; "don't build" list is explicit. |

## Guardrails (non-negotiable)

1. **Not medical advice** — visible banner on every screen. Never suggest doses, never declare a combination safe/unsafe.
2. **Duplicate check is string match only** — printed active ingredients, not medical judgement. Wording: "Possible overlap — ask a pharmacist."
3. **AI never guesses a dose** — uncertain fields flagged for human confirm before scheduling.
4. **Privacy** — per-household access, encryption at rest, demo data marked simulated.
5. **OCR fallback** — if Textract fails on crumpled strips, fall back to typed entry with photo kept as reference.

## MVP (Must)

- Household and member profiles
- Photo upload to S3
- Textract OCR
- Bedrock structuring with confidence flags
- Confirm screen (uncertain fields highlighted, user must confirm)
- Schedule per member
- One reminder channel (SNS email / mocked SMS)
- Missed-dose escalation via Step Functions
- AWS deployment of core

## Should (MVP+)

- Polly read-aloud (elder mode, Hindi/English)
- Duplicate-ingredient flag
- Hindi UI

## Don't build

- Dose recommendations
- Interaction databases
- Pharmacy integrations
- Real SMS

## 2.5-day build plan

- **Fri evening**: Scaffold, Cognito, household + member data model
- **Sat**: Scan pipeline, confirm screen, reminders, escalation workflow
- **Sun**: Polly, duplicate flag, polish. Freeze by early afternoon, record demo, write README

## Demo one-liner

A mother scans a child's syrup and a grandfather's tablets. The app flags one uncertain dose for confirmation. The grandfather misses a dose and his daughter gets the alert. Polly reads the schedule aloud in Hindi.

## Immediate verification tasks

1. Check Bedrock model access and Textract access in your AWS account.
2. Test OCR on 5–6 real medicine strips today.
3. Confirm Cognito + Amplify scaffolding works in your region.
