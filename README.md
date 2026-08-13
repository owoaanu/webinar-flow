# WebinarFlow: AI Webinar Follow-up Automation

WebinarFlow is a reusable AI-powered web application that automates the webinar follow-up content-production pipeline. It ingests speaker transcripts (WebVTT, SRT, or TXT), runs an interactive AI clarification check, generates scannable faith-based follow-up emails, extracts 10 verified verbatim quotes, suggests 3 short-form video clip recommendations, and handles staged staging, testing, and delivery via Listmonk.

---

## 1. System Architecture & Workflow

The application consists of a **FastAPI backend** (Python) and a **sleek, dark-mode single-page frontend** (Vanilla HTML/CSS/JS).

1. **Upload Stage:** The user uploads the `.vtt` / `.srt` / `.txt` transcript file and selects the target Listmonk list and template.
2. **Clarification Stage:** The AI analyzes the transcript and extracts a proposed "Big Idea", context clues, and asks 3 clarification questions. The user can fine-tune the Big Idea and answer the questions.
3. **Workspace Stage:**
   - **Email follow-up:** Edit generated Markdown text with a live HTML split-pane preview.
   - **Verbatim quotes:** Displays 10 quotes extracted from the transcript. The system deterministically checks each quote against the original transcript using a sliding window substring and fuzzy match to ensure they are 100% verbatim.
   - **Video Recommendations:** Displays 3 short-form clip ideas with timestamps, scroll hooks, narrative arcs, and editing tips.
4. **Publish Stage (Launchpad):** Stages the campaign draft in Listmonk. The user can send test emails to verification addresses. Once a test email is sent, the "Approve & Launch" gate unlocks.

---

## 2. Environment Variables Configuration

Create a `.env` file in the root directory (or inject these into Google Cloud Run):

```env
# Google Gemini API Configuration
GEMINI_API_KEY=AIzaSy...             # Get from Google AI Studio (aistudio.google.com)
GEMINI_MODEL=gemini-1.5-flash        # Default lightweight fast model (free tier compliant)

# Listmonk API Configurations
LISTMONK_URL=http://localhost:9000/api  # Publicly reachable URL of your Listmonk instance
LISTMONK_USERNAME=your_username
LISTMONK_PASSWORD=your_password
```

---

## 3. Local Installation & Run

1. **Clone the repository** (or navigate to the workspace):
   ```bash
   cd webinar-flow
   ```

2. **Set up a virtual environment and install requirements:**
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```

3. **Run the local development server:**
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
   *Open [http://localhost:8000](http://localhost:8000) in your browser.*

---

## 4. Google Cloud Run Deployment

Since Google Cloud Run is serverless, it scales to zero instances when the app is idle, keeping hosting costs virtually zero.

### Step 1: Install & Set Up Google Cloud SDK
Make sure you have installed the [gcloud CLI](https://cloud.google.com/sdk/docs/install) locally and authenticated:
```bash
gcloud auth login
gcloud config set project YOUR_GOOGLE_CLOUD_PROJECT_ID
```

### Step 2: Enable Required APIs
Enable Cloud Run, Cloud Build, and Artifact Registry APIs:
```bash
gcloud services enable run.googleapis.com build.googleapis.com artifactregistry.googleapis.com
```

### Step 3: Deploy the Container
Run the following single command from the project root. Google Cloud Build will package the container and deploy it automatically:
```bash
gcloud run deploy webinar-flow \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars="GEMINI_API_KEY=YOUR_GEMINI_KEY,LISTMONK_URL=https://listmonk.yourdomain.com/api,LISTMONK_USERNAME=admin_user,LISTMONK_PASSWORD=admin_password"
```

Once deployment finishes, Cloud Run will output a secure HTTPS URL (e.g. `https://webinar-flow-xxxxx-uc.a.run.app`) where you can access the dashboard.
