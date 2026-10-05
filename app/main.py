import os
import re
import socket
import asyncio
import markdown
import datetime
from typing import List, Dict, Any, Optional
from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from dotenv import load_dotenv

# Prioritize IPv4 socket resolution to prevent Linux IPv6 handshake deadlocks
_orig_getaddrinfo = socket.getaddrinfo
def _ipv4_first_getaddrinfo(host, port, family=0, type=0, proto=0, flags=0):
    try:
        if family == 0 or family == socket.AF_UNSPEC:
            res = _orig_getaddrinfo(host, port, socket.AF_INET, type, proto, flags)
            if res:
                return res
    except Exception:
        pass
    return _orig_getaddrinfo(host, port, family, type, proto, flags)

socket.getaddrinfo = _ipv4_first_getaddrinfo

# Import services
from app.services.verifier import parse_subtitles, verify_quote
from app.services.gemini import GeminiClient, normalize_video_recommendation
from app.services.listmonk import ListmonkClient
from app.db import init_db, get_all_webinars, get_webinar, create_webinar, update_webinar, delete_webinar


load_dotenv()

app = FastAPI(
    title="AI Webinar Follow-up Automation API",
    description="Backend API for automating transcript processing, Gemini analysis, and Listmonk integrations.",
    version="1.0.0"
)

# Enable CORS for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize API clients
gemini_client = GeminiClient()
listmonk_client = ListmonkClient()


import asyncio

@app.on_event("startup")
async def startup_event():
    init_db()
    # Pre-warm connection pool and pre-fetch Listmonk metadata in background
    async def _warmup():
        try:
            get_all_webinars()
            await listmonk_client.test_connection()
            await listmonk_client.get_lists()
            await listmonk_client.get_templates()
        except Exception as e:
            print(f"Background warmup notice: {e}")
    asyncio.create_task(_warmup())


@app.on_event("shutdown")
async def shutdown_event():
    await listmonk_client.close()


# -------------------------------------------------------------
# Pydantic Schemas for Requests
# -------------------------------------------------------------

class GenerateRequest(BaseModel):
    webinar_id: Optional[int] = None
    transcript_text: Optional[str] = ""
    big_idea: str
    action_focus: str
    clarification_answers: List[str]
    sign_off_name: Optional[str] = "Dr. Mayaki"
    episode_number: Optional[str] = "7"
    google_meet_link: Optional[str] = "https://meet.google.com/oyk-qxzx-jys"
    episode_date_time: Optional[str] = "Tuesday, August 11th, 2026 at 8:00 PM WAT / 3 pm EST"


class CampaignCreateRequest(BaseModel):
    webinar_id: Optional[int] = None
    name: Optional[str] = None
    subject: str
    body_markdown: str
    list_ids: List[int]
    template_id: Optional[int] = None
    tags: Optional[List[str]] = None


class TestCampaignRequest(BaseModel):
    email: Optional[str] = None
    emails: Optional[List[str]] = None


class WebinarCreateRequest(BaseModel):
    title: str


class WebinarUpdateRequest(BaseModel):
    title: Optional[str] = None
    transcript_text: Optional[str] = None
    big_idea: Optional[str] = None
    action_focus: Optional[str] = None
    clarification_answers: Optional[List[str]] = None
    questions: Optional[List[str]] = None
    sign_off_name: Optional[str] = None
    episode_number: Optional[str] = None
    google_meet_link: Optional[str] = None
    episode_date_time: Optional[str] = None
    email_subject: Optional[str] = None
    email_body_markdown: Optional[str] = None
    template_id: Optional[int] = None
    list_ids: Optional[List[int]] = None
    campaign_id: Optional[int] = None
    campaign_status: Optional[str] = None
    quotes: Optional[List[Dict[str, Any]]] = None
    video_recommendations: Optional[List[Dict[str, Any]]] = None
    current_stage: Optional[str] = None


# -------------------------------------------------------------
# REST Endpoints
# -------------------------------------------------------------

@app.get("/api/health")
async def health_check():
    """Returns the health status of external services (Gemini and Listmonk)."""
    listmonk_ok = await listmonk_client.test_connection()
    gemini_ok = gemini_client.is_configured()
    
    return {
        "status": "ok" if (listmonk_ok and gemini_ok) else "degraded",
        "services": {
            "gemini_api": {
                "configured": gemini_ok,
                "status": "ok" if gemini_ok else "missing_key"
            },
            "listmonk_api": {
                "reachable": listmonk_ok,
                "status": "ok" if listmonk_ok else "unreachable"
            }
        }
    }


@app.get("/api/lists")
async def get_lists():
    """Fetches subscriber lists from Listmonk."""
    try:
        lists = await listmonk_client.get_lists()
        return {"lists": lists}
    except Exception as e:
        return {"lists": [], "warning": f"Listmonk unreachable: {str(e)}"}


@app.get("/api/templates")
async def get_templates():
    """Fetches templates from Listmonk."""
    try:
        templates = await listmonk_client.get_templates()
        return {"templates": templates}
    except Exception as e:
        return {"templates": [], "warning": f"Listmonk unreachable: {str(e)}"}


@app.get("/api/templates/{template_id}")
async def get_template_detail(template_id: int):
    """Fetches single template details (including HTML body) from Listmonk."""
    try:
        template = await listmonk_client.get_template(template_id)
        return {"template": template}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch template detail: {str(e)}")


@app.get("/api/campaigns/{campaign_id}")
async def get_campaign_detail(campaign_id: int):
    """Fetches single campaign details from Listmonk."""
    try:
        campaign = await listmonk_client.get_campaign(campaign_id)
        return {"campaign": campaign}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch campaign detail: {str(e)}")


# --- Webinars CRUD Endpoints ---

@app.get("/api/webinars")
async def get_webinars_list():
    """Retrieves all webinars from the SQLite database."""
    try:
        webinars = get_all_webinars()
        return {"webinars": webinars}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database fetch failed: {str(e)}")


@app.get("/api/webinars/{webinar_id}")
async def get_webinar_detail(webinar_id: int):
    """Retrieves details of a single webinar from database."""
    webinar = get_webinar(webinar_id)
    if not webinar:
        raise HTTPException(status_code=404, detail="Webinar not found.")
    return webinar


@app.post("/api/webinars")
async def create_webinar_record(req: WebinarCreateRequest):
    """Manually creates a new blank webinar record."""
    try:
        webinar_id = create_webinar(title=req.title, current_stage="upload")
        return {"webinar_id": webinar_id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create webinar: {str(e)}")


@app.put("/api/webinars/{webinar_id}")
async def update_webinar_record(webinar_id: int, req: WebinarUpdateRequest):
    """Updates fields of a webinar record in database."""
    # Build updates dict filter out None values
    updates = {k: v for k, v in req.model_dump().items() if v is not None}
    try:
        success = update_webinar(webinar_id, updates)
        if not success:
            # Maybe nothing changed or record doesn't exist
            pass
        return {"success": True}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update webinar: {str(e)}")


@app.delete("/api/webinars/{webinar_id}")
async def delete_webinar_record(webinar_id: int):
    """Deletes a webinar from SQLite database."""
    try:
        success = delete_webinar(webinar_id)
        if not success:
            raise HTTPException(status_code=404, detail="Webinar not found.")
        return {"success": True}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete webinar: {str(e)}")


@app.post("/api/pre-analyze")
@app.post("/api/webinars/upload")
async def pre_analyze(
    file: UploadFile = File(...),
    episode_number: Optional[str] = Form("7"),
    sign_off_name: Optional[str] = Form("Dr. Mayaki"),
    google_meet_link: Optional[str] = Form(""),
    episode_date_time: Optional[str] = Form("")
):
    """
    Step 1: Uploads subtitle file, parses it, runs Gemini pre-analysis,
    saves the newly created webinar in SQLite, and returns pre-analysis + webinar_id.
    """
    try:
        contents = await file.read()
        transcript_text = contents.decode("utf-8", errors="ignore")
        
        # Parse subtitles
        segments = parse_subtitles(transcript_text)
        if not segments:
            raise HTTPException(status_code=400, detail="Empty or invalid subtitle/transcript format.")
            
        full_text = " ".join([seg["text"] for seg in segments])
        
        # Run pre-analysis using Gemini
        pre_analysis_result = await gemini_client.run_pre_analysis(full_text)
        
        # Determine episode number from pre-analysis or defaults
        default_title = f"Webinar - {file.filename.rsplit('.', 1)[0]}"
        
        # Create SQLite database entry immediately
        webinar_id = create_webinar(
            title=default_title,
            transcript_text=transcript_text,
            big_idea=pre_analysis_result.big_idea,
            action_focus=pre_analysis_result.action_focus_suggestion,
            questions=pre_analysis_result.questions,
            sign_off_name=sign_off_name or "Dr. Mayaki",
            episode_number=episode_number or "7",
            google_meet_link=google_meet_link or "",
            episode_date_time=episode_date_time or "",
            current_stage="clarify"
        )
        
        return {
            "webinar_id": webinar_id,
            "title": default_title,
            "transcript_text": transcript_text,
            "segments_count": len(segments),
            "big_idea": pre_analysis_result.big_idea,
            "context_clues": pre_analysis_result.context_clues,
            "action_focus_suggestion": pre_analysis_result.action_focus_suggestion,
            "questions": pre_analysis_result.questions,
            "episode_number": episode_number,
            "sign_off_name": sign_off_name
        }
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Pre-analysis failed: {str(e)}")


@app.post("/api/generate")
@app.post("/api/webinars/generate")
async def generate_content(req: GenerateRequest):
    """
    Step 2: Takes user choices and clarification answers,
    generates email body, video recommendations, and verbatim quotes.
    Runs quotes through deterministic validation, saves data to SQLite, and returns verified outputs.
    """
    try:
        transcript = req.transcript_text or ""
        if not transcript.strip() and req.webinar_id:
            w = get_webinar(req.webinar_id)
            if w and w.get("transcript_text"):
                transcript = w["transcript_text"]

        segments = parse_subtitles(transcript)
        full_text = " ".join([seg["text"] for seg in segments]) if segments else transcript
        
        # Generate raw artifacts via Gemini
        generated = await gemini_client.run_generation(
            transcript_text=full_text,
            big_idea=req.big_idea,
            action_focus=req.action_focus,
            clarification_answers=req.clarification_answers,
            sign_off_name=req.sign_off_name or "Dr. Mayaki",
            episode_number=req.episode_number or "7",
            google_meet_link=req.google_meet_link or "",
            episode_date_time=req.episode_date_time or ""
        )
        
        # Deterministically verify candidate quotes in a worker thread
        def _verify_all():
            return [verify_quote(quote, segments) for quote in generated.candidate_quotes]

        verified_quotes = await asyncio.to_thread(_verify_all)
            
        video_recs = [normalize_video_recommendation(rec) for rec in generated.video_recommendations]
        
        # Update SQLite DB webinar details
        if req.webinar_id:
            updates = {
                "big_idea": req.big_idea,
                "action_focus": req.action_focus,
                "clarification_answers": req.clarification_answers,
                "sign_off_name": req.sign_off_name,
                "episode_number": req.episode_number,
                "google_meet_link": req.google_meet_link,
                "episode_date_time": req.episode_date_time,
                "email_subject": generated.email_subject,
                "email_body_markdown": generated.email_body_markdown,
                "quotes": verified_quotes,
                "video_recommendations": video_recs,
                "current_stage": "workspace"
            }
            update_webinar(req.webinar_id, updates)
            
        latest_webinar = get_webinar(req.webinar_id) if req.webinar_id else None
        return {
            "webinar": latest_webinar,
            "email_subject": generated.email_subject,
            "email_body_markdown": generated.email_body_markdown,
            "candidate_quotes": verified_quotes,
            "video_recommendations": video_recs
        }
    except HTTPException as he:
        raise he
    except Exception as e:
        print(f"Content generation error: {e}")
        raise HTTPException(status_code=500, detail=f"Content generation failed: {str(e)}")


@app.post("/api/webinars/{webinar_id}/regenerate-quotes")
async def regenerate_quotes_endpoint(webinar_id: int):
    """
    On-demand quotes regeneration. Fetches webinar context, queries Gemini,
    verifies quotes against transcript in a worker thread, saves to database, and returns results.
    """
    webinar = get_webinar(webinar_id)
    if not webinar:
        raise HTTPException(status_code=404, detail="Webinar not found.")
        
    try:
        segments = parse_subtitles(webinar["transcript_text"])
        full_text = " ".join([seg["text"] for seg in segments])
        
        raw_quotes = await gemini_client.regenerate_quotes(
            transcript_text=full_text,
            big_idea=webinar["big_idea"] or "",
            action_focus=webinar["action_focus"] or "Spiritual Focus",
            clarification_answers=webinar["clarification_answers"] or []
        )
        
        def _verify_all():
            return [verify_quote(quote, segments) for quote in raw_quotes]

        verified_quotes = await asyncio.to_thread(_verify_all)
            
        # Update DB
        update_webinar(webinar_id, {"quotes": verified_quotes})
        return {"candidate_quotes": verified_quotes}
    except Exception as e:
        print(f"Quotes regeneration error: {e}")
        raise HTTPException(status_code=500, detail=f"Quotes regeneration failed: {str(e)}")


@app.post("/api/webinars/{webinar_id}/regenerate-videos")
async def regenerate_videos_endpoint(webinar_id: int):
    """
    On-demand video recommendations regeneration. Fetches webinar context,
    queries Gemini, saves normalized recommendations to database, and returns results.
    """
    webinar = get_webinar(webinar_id)
    if not webinar:
        raise HTTPException(status_code=404, detail="Webinar not found.")
        
    try:
        segments = parse_subtitles(webinar["transcript_text"])
        full_text = " ".join([seg["text"] for seg in segments])
        
        raw_videos = await gemini_client.regenerate_videos(
            transcript_text=full_text,
            big_idea=webinar["big_idea"] or "",
            action_focus=webinar["action_focus"] or "Spiritual Focus",
            clarification_answers=webinar["clarification_answers"] or []
        )
        
        video_recs = [normalize_video_recommendation(rec) for rec in raw_videos]
        
        # Update DB
        update_webinar(webinar_id, {"video_recommendations": video_recs})
        return {"video_recommendations": video_recs}
    except Exception as e:
        print(f"Video recommendations regeneration error: {e}")
        raise HTTPException(status_code=500, detail=f"Video recommendations regeneration failed: {str(e)}")


@app.post("/api/campaigns")
@app.post("/api/campaigns/stage")
async def create_campaign(req: CampaignCreateRequest):
    """
    Step 3: Compiles Markdown to HTML, creates the Listmonk campaign draft, and updates SQLite DB campaign_id.
    """
    try:
        # Compile Markdown to HTML
        compiled_html = markdown.markdown(req.body_markdown, extensions=['extra', 'nl2br'])
        camp_name = req.name or f"Webinar Campaign - {req.subject[:50]}"
        
        campaign = await listmonk_client.create_campaign(
            name=camp_name,
            subject=req.subject,
            list_ids=req.list_ids,
            body_content=compiled_html,
            template_id=req.template_id,
            tags=req.tags,
            content_type="html"
        )
        
        campaign_id = campaign.get("id")
        
        if req.webinar_id and campaign_id:
            update_webinar(req.webinar_id, {
                "campaign_id": campaign_id,
                "campaign_status": "staged",
                "current_stage": "publish",
                "email_subject": req.subject,
                "email_body_markdown": req.body_markdown,
                "template_id": req.template_id,
                "list_ids": req.list_ids
            })
            
        return {"campaign_id": campaign_id}
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create Listmonk campaign: {str(e)}")


@app.put("/api/campaigns/{campaign_id}")
async def update_listmonk_campaign(campaign_id: int, req: CampaignCreateRequest):
    """
    Updates campaign details (subject, body, list_ids) in Listmonk and updates SQLite DB.
    """
    try:
        compiled_html = markdown.markdown(req.body_markdown, extensions=['extra', 'nl2br'])
        camp_name = req.name or f"Webinar Campaign - {req.subject[:50]}"
        
        campaign = await listmonk_client.update_campaign(
            campaign_id=campaign_id,
            name=camp_name,
            subject=req.subject,
            list_ids=req.list_ids,
            body_content=compiled_html,
            template_id=req.template_id,
            tags=req.tags,
            content_type="html"
        )
        
        if req.webinar_id:
            update_webinar(req.webinar_id, {
                "email_subject": req.subject,
                "email_body_markdown": req.body_markdown,
                "template_id": req.template_id,
                "list_ids": req.list_ids
            })
            
        return {"campaign_id": campaign_id, "success": True}
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update Listmonk campaign: {str(e)}")


@app.post("/api/campaigns/{campaign_id}/test")
async def test_campaign(campaign_id: int, req: TestCampaignRequest):
    """
    Step 4: Sends test email of a campaign to specified email addresses.
    """
    try:
        email_list = req.emails or []
        if req.email and req.email not in email_list:
            email_list.append(req.email)
            
        if not email_list:
            raise HTTPException(status_code=400, detail="No test email addresses provided.")
            
        success = await listmonk_client.send_test(campaign_id, email_list)
        if not success:
            raise HTTPException(status_code=400, detail="Test send rejected by Listmonk.")
        return {"success": True}
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to send test: {str(e)}")


@app.post("/api/campaigns/{campaign_id}/send")
async def send_campaign(campaign_id: int, webinar_id: Optional[int] = None):
    """
    Step 5: Updates campaign status to running to trigger final sending, and locks webinar.
    """
    try:
        success = await listmonk_client.send_campaign(campaign_id)
        if not success:
            raise HTTPException(status_code=400, detail="Failed to launch campaign.")
            
        if webinar_id:
            update_webinar(webinar_id, {
                "campaign_status": "sent"
            })
            
        return {"success": True}
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to launch campaign: {str(e)}")


# -------------------------------------------------------------
# Serves Static Frontend
# -------------------------------------------------------------

# Resolve static directory dynamically relative to this file (app/main.py)
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")

# Route to serve main index file for root path
@app.get("/")
async def read_index():
    index_path = os.path.join(STATIC_DIR, "index.html")
    if os.path.exists(index_path):
        return FileResponse(index_path)
    return {"message": "Web interface static folder is loading..."}

# Mount static folder
app.mount("/", StaticFiles(directory=STATIC_DIR), name="static")

