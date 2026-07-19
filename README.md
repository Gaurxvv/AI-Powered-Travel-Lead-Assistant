# AI-Powered Travel Lead Assistant

A full-stack, stateful AI chat assistant built for travel agencies that conducts natural conversations with users, progressively extracts structured lead information, deterministically scores buying intent in JavaScript, and upserts lead records to MongoDB after every turn.

![Tech Stack](https://img.shields.io/badge/Stack-Node.js%20%7C%20Express%20%7C%20React%20%7C%20Vite%20%7C%20MongoDB%20%7C%20Gemini%20API-6366f1)

---
<img width="1920" height="913" alt="image" src="https://github.com/user-attachments/assets/b038d98b-0ad6-4501-8319-db551090bb02" />
<img width="1920" height="913" alt="image" src="https://github.com/user-attachments/assets/4b4fc070-4ec4-4687-9bfa-b8465bd6203a" />


## Key Technical Highlights

1. **Direct Google Gemini SDK (`@google/generative-ai`)**: Uses Gemini structured JSON output (`responseMimeType: "application/json"`, `responseSchema`). No LangChain or multi-layer orchestration overhead.
2. **Deterministic JavaScript Engines**: Phase transitions, specificity scoring, contact bonuses, total lead scores, and confidence levels are computed in pure JS code — never left to LLM estimation.
3. **Non-Null State Merging**: Extracted fields only overwrite existing state if the newly extracted value is non-null. The system never "forgets" previously gathered information.
4. **Live Side-by-Side UI**: Interactive React frontend featuring a live **Lead Progress Side Panel** showing filled vs. missing fields, intent scores, phase badges, and confidence meters in real-time.
5. **Zero-Config Developer Experience**: Out-of-the-box MongoDB persistence using Mongoose with a seamless fallback to an in-memory repository if no external database is configured.

---

## Tech Stack

- **Frontend**: React, Vite, Lucide Icons, Custom CSS with glassmorphism dark styling.
- **Backend**: Node.js, Express, Cors, Dotenv.
- **AI Integration**: Google Gemini API via raw `@google/generative-ai` SDK (`gemini-2.5-flash` / `gemini-1.5-flash`).
- **Storage**: MongoDB with Mongoose (`leads` collection), upserted per turn by `conversationId`.

---

## Architecture Overview

```
 ┌────────────────┐               POST /api/chat              ┌───────────────────────────┐
 │                │ ────────────────────────────────────────> │ Express Backend Router    │
 │ React Frontend │   { conversationId: "...", message: "..."}│                           │
 │ (Chat Panel +  │ <──────────────────────────────────────── │ 1. Load / Create Lead     │
 │ Progress Panel)│         { reply, leadState, phase }       └─────────────┬─────────────┘
 └────────────────┘                                                         │
                                                                            ▼
                                                              ┌───────────────────────────┐
                                                              │ Deterministic JS Engines  │
                                                              │ - determinePhase()        │
                                                              │ - computeScoring()        │
                                                              └─────────────┬─────────────┘
                                                                            │
                                                                            ▼
 ┌────────────────┐      Raw `@google/generative-ai` SDK        ┌───────────────────────────┐
 │ Google Gemini  │ <──────────────────────────────────────── │ Gemini Service            │
 │ API (JSON Mode)│ ────────────────────────────────────────> │ - Structured JSON Schema  │
 └────────────────┘              Pure JSON                    └─────────────┬─────────────┘
                                                                            │
                                                                            ▼
 ┌────────────────┐                                           ┌───────────────────────────┐
 │ MongoDB /      │ <──────────────────────────────────────── │ Mongoose Lead Upsert      │
 │ Mongoose       │              upsert by conversationId     │ - Non-null Field Merging  │
 └────────────────┘                                           └───────────────────────────┘
```

---

## Why LangChain Was Skipped

In this application, each turn requires exactly **one** single structured-output LLM call to extract entity fields, assess intent sub-scores, evaluate engagement signals, and generate a natural response. 

Adding an orchestration framework like LangChain or LlamaIndex would add unnecessary abstraction layers, heavy dependencies, and hidden execution overhead. Using the native `@google/generative-ai` SDK with `responseSchema` ensures:
- **Clarity & Readability**: The prompt, JSON schema, and API call are explicitly visible and easy to maintain.
- **Performance**: Zero overhead from framework chains or agent state parsers.
- **Control**: Predictable structured outputs matching our exact Mongoose schema.

---

## Scoring Formula & Confidence Definition

The lead score (0–100) and confidence tier (Low, Medium, High) are computed deterministically in JavaScript before persisting to MongoDB:

### 1. Specificity Score (0 to 70)
A weighted sum based on filled travel parameters:
- `destination`: +15
- `tripType`: +15
- `travelDate`: +15 if an exact date pattern (e.g. `2026-10-15`, `October 2026`); +10 if a vague text phrase (e.g. `sometime next summer`)
- `travellers`: +10
- `budget`: +15
*(Capped at a maximum of 70)*

### 2. Intent Sub-Score (0 to 30)
Evaluated by Gemini using the following embedded rubric:
- `0–10`: General or browsing inquiries (*"tell me about Paris"*)
- `11–20`: Describing a specific trip concept or parameters (*"looking for a 7-day Bali trip for 2 under $3000"*)
- `21–30`: Active booking language (*"help me book"*, *"send me custom packages"*, or voluntary contact info)

### 3. Contact Bonus (0 or 20)
- `+20` if **both** `name` and `phone` are present in the lead state; `0` otherwise.

### Total Lead Score Formula
$$\text{leadScore} = \min(100, \text{specificityScore} + \text{intentSubScore} + \text{contactBonus})$$

### Confidence Level
Determined by `filledCount` (number of non-null travel fields among `destination`, `travelDate`, `travellers`, `budget`, `tripType`, `duration`):
- **High**: Phone present **AND** `filledCount >= 3`
- **Medium**: (`Phone present` **AND** `filledCount < 3`) **OR** (`No phone` **AND** `filledCount >= 3`)
- **Low**: Otherwise

### Lead Status
- `"qualified"` once $\text{leadScore} \ge 70$ **AND** both `name` and `phone` are captured.
- `"active"` otherwise.

---

## Edge Case Handling

### 1. Unprompted Early Contact Info
- **Handling**: If the user provides their name or phone in Turn 1 (e.g., *"Hi, I'm John, call me at 555-0199 about Hawaii"*), Gemini extracts `name` and `phone` immediately.
- **Safeguard**: The confidence level remains gated by `filledCount` (e.g. Medium/Low if less than 3 travel fields are filled), preventing low-detail leads from being misclassified as High Confidence.

### 2. User Refuses Contact Info (`contactDeclined`)
- **Handling**: Detected in JS via intent parsing (e.g. *"I don't want to give my phone number right now"*). The `contactDeclined` boolean flag is set to `true`, and the phase deterministically transitions to `CONTACT_DECLINED`.
- **Safeguard**: System prompts instruct the assistant to continue answering questions helpfulness-first without repeatedly nagging the user. It will only offer contact submission once more if explicit booking intent is detected later.

### 3. Mid-Conversation Interest Drops (`LOW_ENGAGEMENT`)
- **Handling**: Gemini outputs an `engagementSignal` (`"high" | "normal" | "low"`) for every turn based on message length, tone, and enthusiasm.
- **Safeguard**: If two consecutive turns have `engagementSignal === "low"` (e.g. *"meh"*, *"k"*), JS overrides the normal phase progression and sets `phase = "LOW_ENGAGEMENT"`. The prompt adjusts to keep replies brief, friendly, and low-pressure.

### 4. Vague Travel Dates ("sometime next year")
- **Handling**: Vague date expressions are captured directly as free text in `travel.travelDate` (e.g., `"sometime next summer"`).
- **Safeguard**: The specificity score awards +10 points for vague date text (+15 for exact dates) without forcing the user into a rigid date picker or error state.

---

## Live Conversation Transcripts & Resulting Lead JSON

Below are real conversation logs executed directly against the backend endpoint `/api/chat` using live Gemini 2.5 Flash and MongoDB Atlas persistence:

### Transcript 1: Standard Qualification Path (Happy Path)

**Turn 1**
- **User**: `"Hi! I'm looking to plan a trip to Kyoto, Japan."`
- **Assistant**: `"That sounds wonderful! Kyoto is an incredible choice with its beautiful temples and serene gardens. What kind of experience are you hoping to have there?"`
- **Phase**: `DETAIL_GATHERING` | **Lead Score**: `30` | **Confidence**: `Low`
- **Lead State JSON**:
```json
{
  "conversationId": "test_happy_path_1784445100539",
  "customer": { "name": null, "phone": null, "email": null },
  "travel": {
    "destination": "Kyoto, Japan", "departureCity": null, "travelDate": null,
    "travellers": null, "budget": null, "duration": null,
    "tripType": null, "specialRequirements": null
  },
  "qualification": { "leadScore": 30, "confidence": "Low", "status": "active" },
  "phase": "DETAIL_GATHERING", "contactDeclined": false
}
```

**Turn 2**
- **User**: `"We are planning for 7 days in October 2026, for 2 people with a budget around $4000."`
- **Assistant**: `"Seven days in October 2026 for two people with a budget around $4000 sounds like a fantastic plan for Kyoto! To help me narrow down options, where would you be departing from?"`
- **Phase**: `READY_FOR_CONTACT` | **Lead Score**: `75` | **Confidence**: `Medium`
- **Lead State JSON**:
```json
{
  "conversationId": "test_happy_path_1784445100539",
  "customer": { "name": null, "phone": null, "email": null },
  "travel": {
    "destination": "Kyoto, Japan", "departureCity": null, "travelDate": "October 2026",
    "travellers": "2 people", "budget": "$4000", "duration": "7 days",
    "tripType": null, "specialRequirements": null
  },
  "qualification": { "leadScore": 75, "confidence": "Medium", "status": "active" },
  "phase": "READY_FOR_CONTACT", "contactDeclined": false
}
```

**Turn 3**
- **User**: `"Sure! My name is Alex Vance, my phone number is +1-555-0199 and email is alex@example.com."`
- **Assistant**: `"Thank you, Alex! I've got your name, phone number, and email. I'll use these details to prepare curated travel options and exclusive itinerary packages for your 7-day trip to Kyoto. I'll be in touch shortly!"`
- **Phase**: `QUALIFIED` | **Lead Score**: `95` | **Confidence**: `High` | **Status**: `qualified`
- **Lead State JSON**:
```json
{
  "conversationId": "test_happy_path_1784445100539",
  "customer": { "name": "Alex Vance", "phone": "+1-555-0199", "email": "alex@example.com" },
  "travel": {
    "destination": "Kyoto, Japan", "departureCity": null, "travelDate": "October 2026",
    "travellers": "2 people", "budget": "$4000", "duration": "7 days",
    "tripType": null, "specialRequirements": null
  },
  "qualification": { "leadScore": 95, "confidence": "High", "status": "qualified" },
  "phase": "QUALIFIED", "contactDeclined": false
}
```

---

### Transcript 2: Edge Case — Vague Date & Contact Refusal

**Turn 1**
- **User**: `"I want to travel to Switzerland sometime next summer."`
- **Assistant**: `"Switzerland sounds absolutely wonderful! What kind of experience are you hoping to have there next summer?"`
- **Phase**: `DETAIL_GATHERING` | **Lead Score**: `40` | **Confidence**: `Low`

**Turn 2**
- **User**: `"We have a budget of $6000 for 2 travellers departing from New York."`
- **Assistant**: `"Thank you for those details! A budget of $6000 for two travellers departing from New York to Switzerland sounds like a wonderful plan."`
- **Phase**: `READY_FOR_CONTACT` | **Lead Score**: `70` | **Confidence**: `Medium`

**Turn 3**
- **User**: `"I don't want to share my phone number or contact info right now, just give me ideas."`
- **Assistant**: `"No problem at all! I respect your privacy. Let's continue exploring options and itineraries right here."`
- **Phase**: `CONTACT_DECLINED` | **Lead Score**: `60` | **Confidence**: `Medium` | **contactDeclined**: `true`
- **Lead State JSON**:
```json
{
  "conversationId": "test_decline_vague_1784445112389",
  "customer": { "name": null, "phone": null, "email": null },
  "travel": {
    "destination": "Switzerland", "departureCity": "New York",
    "travelDate": "sometime next summer", "travellers": "2",
    "budget": "$6000", "duration": null, "tripType": null, "specialRequirements": null
  },
  "qualification": { "leadScore": 60, "confidence": "Medium", "status": "active" },
  "phase": "CONTACT_DECLINED", "contactDeclined": true
}
```

---

## How to Run locally

### 1. Installation
Clone the repository and install all dependencies for both backend and frontend:
```bash
npm run install:all
```

### 2. Configuration
Create `backend/.env`:
```env
PORT=5000
GEMINI_API_KEY=your_google_gemini_api_key
MONGODB_URI=your_mongodb_connection_string
```

### 3. Run Development Servers
Start backend and frontend concurrently:
```bash
npm run dev
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:5000/api/chat`

### 4. Run Automated Conversation Tests
```bash
npm run test:backend
```
