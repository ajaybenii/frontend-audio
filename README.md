# Edy AI Interview — Standalone Vite + React App

A standalone React/Vite app that replaces the iframe-based AI audio interview.
Candidates open a link, complete a setup flow, and do the interview — all within this app.

---

## Candidate Link Format

```
https://your-domain.com/Step1/<user_id>/<video_token>
```

Example:
```
https://dev.d2843rwc3k0oj0.amplifyapp.com/Step1/7d3e5caa-f164-44e6-a22c-55e483717a08/019d6396-5e09-702c-913e-def94a9e6122
```

---

## Flow

```
/Step1/:user_id/:video_token
    ↓  (fetches assessment_result + assessment data)
/stepInstruction/:user_id/:video_token
    ↓  (candidate verifies info + accepts consent)
/stepAssessment/:user_id/:video_token
    ↓  (calls /create/conversations, gets WS URL)
ConversationalInterview (our own audio UI — no iframe)
    ↓  (interview ends → persists transcript → marks assessment complete)
Success screen
```

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Copy env file and fill in your API URL
cp .env.example .env
# Edit VITE_API_BASE_URL in .env

# 3. Copy files from old repo (see section below)

# 4. Run dev server
npm run dev
# Opens at http://localhost:5173

# 5. Build for production
npm run build
# Deploy /dist to Netlify, Vercel, Amplify, etc.
```

---

## Files to Copy from Old Repo

### REQUIRED — must copy these or the app won't work:

| Old Repo Path | → | New Repo Path |
|---|---|---|
| `src/hooks/useCustomHook.js` | → | `src/hooks/useCustomHook.js` |
| `src/hooks/GlobalContext.js` | → | `src/hooks/GlobalContext.js` |
| `src/hooks/useDeviceInfo.js` | → | `src/hooks/useDeviceInfo.js` |
| `src/config/baseUrls.js` | → | `src/config/baseUrls.js` |
| `src/components/errorhandling.js` | → | `src/components/errorhandling.js` |
| `src/components/SurveyJs/ep.js` | → | `src/components/SurveyJs/ep.js` |

### Instruction JSON files — copy and put in `src/assets/instructions/`:

| Old Repo Path | → | New Repo Path |
|---|---|---|
| `src/components/SurveyJs/SurveyJsConstant/englishInstruction.json` | → | `src/assets/instructions/englishInstruction.json` |
| `src/components/SurveyJs/SurveyJsConstant/arabicInstructions.json` | → | `src/assets/instructions/arabicInstructions.json` |
| `src/components/SurveyJs/SurveyJsConstant/germanInstruction.json` | → | `src/assets/instructions/germanInstruction.json` |
| `src/components/SurveyJs/SurveyJsConstant/italicInstructions.json` | → | `src/assets/instructions/italicInstructions.json` |
| `src/components/SurveyJs/SurveyJsConstant/hindiInstructions.json` | → | `src/assets/instructions/hindiInstructions.json` |
| `src/components/SurveyJs/SurveyJsConstant/kannadaInstructions.json` | → | `src/assets/instructions/kannadaInstructions.json` |

### Image assets — copy and put in `src/assets/images/`:

| Old Repo Path | → | New Repo Path |
|---|---|---|
| `src/assets/Images/computer_background_img.png` | → | `src/assets/images/computer_background_img.png` |
| `src/assets/Images/computer_background_img2.png` | → | `src/assets/images/computer_background_img2.png` |
| `src/assets/Images/computer_background_mobile.png` | → | `src/assets/images/computer_background_mobile.png` |
| `src/assets/Images/login_finish_desktop.png` | → | `src/assets/images/login_finish_desktop.png` |
| `src/assets/Images/Reciept_logo.gif` | → | `src/assets/images/Reciept_logo.gif` |
| `src/assets/Images/Success_message.gif` | → | `src/assets/images/Success_message.gif` |
| `src/assets/UserIcon.png` | → | `src/assets/images/UserIcon.png` |
| `src/assets/EmailIcon.png` | → | `src/assets/images/EmailIcon.png` |
| `src/assets/BuildingIcon.png` | → | `src/assets/images/BuildingIcon.png` |
| `src/assets/BriefcaseIcon.png` | → | `src/assets/images/BriefcaseIcon.png` |
| `src/assets/CalendarIcon.png` | → | `src/assets/images/CalendarIcon.png` |

---

## Project Structure

```
src/
├── App.jsx                         ← Router (all 3 routes + 2mgs variants)
├── main.jsx
├── index.css                       ← Tailwind + custom keyframes
├── lib/utils.js                    ← cn() helper
├── config/
│   └── baseUrls.js                 ← COPY FROM OLD REPO
├── hooks/
│   ├── useCustomHook.js            ← COPY FROM OLD REPO
│   ├── GlobalContext.js            ← COPY FROM OLD REPO
│   └── useDeviceInfo.js            ← COPY FROM OLD REPO
├── components/
│   ├── errorhandling.js            ← COPY FROM OLD REPO
│   ├── SurveyJs/
│   │   └── ep.js                   ← COPY FROM OLD REPO (premium proctoring)
│   └── ConversationalInterview/
│       └── ConversationalInterview.jsx  ← NEW: full audio interview UI
├── assets/
│   ├── instructions/               ← COPY JSON files from old repo
│   └── images/                     ← COPY image files from old repo
└── pages/
    ├── Step1/
    │   └── Step1Page.jsx           ← NEW: entry redirect
    ├── StepInstruction/
    │   └── StepInstructionPage.jsx ← NEW: info form + consent
    └── StepAssessment/
        └── StepAssessmentPage.jsx  ← NEW: status check + interview launcher
```

---

## How ConversationalInterview Works (No iframe)

1. Calls `/create/conversations` to get a WebSocket URL from the backend.
2. Connects via WebSocket using Gemini Live API message format (`realtimeInput`, `serverContent`, etc.).
3. Streams mic audio at 16kHz PCM via AudioWorklet.
4. Streams video frames at 1fps as base64 JPEG.
5. Plays back AI audio at 24kHz with time-based echo cancellation.
6. Shows live transcript (streaming AI + user bubbles).
7. On end → calls `onComplete(transcript)` → `StepAssessmentPage` persists to backend.

---

## Deployment

### Netlify
```bash
npm run build
# Drag /dist folder to netlify.com
# Add _redirects file: /* /index.html 200
```

### Vercel / Amplify
```bash
npm run build
# Set build command: npm run build
# Set output dir: dist
# Add rewrite rule: /* → /index.html
```

### Important: SPA redirect rule
Since this is a React SPA with React Router, you must configure your host to redirect all routes to `index.html`.

For Netlify, create `public/_redirects`:
```
/* /index.html 200
```

---

## License
MIT
