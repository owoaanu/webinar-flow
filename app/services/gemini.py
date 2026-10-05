import os
import re
import socket
import asyncio
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field
from google import genai
from google.genai import types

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

# -------------------------------------------------------------
# Structured Output Schemas
# -------------------------------------------------------------

class ClarificationStageOutput(BaseModel):
    big_idea: str = Field(description="The overarching central theme or core message of the sermon transcript.")
    context_clues: str = Field(description="Specific scriptural references, slides, or transcript ambiguities that need attention.")
    action_focus_suggestion: str = Field(description="Recommendation of whether action steps should skew towards internal spiritual shift or external social/behavioral adjustments.")
    questions: list[str] = Field(description="Exactly 3 targeted clarification questions to refine the email follow-up based on the question framework.")


class VideoRecommendation(BaseModel):
    title: str = Field(description="Catchy, high-click title for the short-form video clip.")
    timestamps: str = Field(description="Timestamp range in the transcript, e.g. '00:05:12.300 --> 00:06:15.500'. Specify if it's a single clip or multi-segment stitch.")
    hook: str = Field(description="The exact opening quote or visual cue in the first 3 seconds to capture attention.")
    narrative_arc: str = Field(description="A concise paragraph explaining what happens in this clip, why it resonates with young adults, and how it contrasts a toxic secular mindset with biblical reality.")
    action_point: str = Field(description="Exactly 1 highly practical, low-barrier internal or social action point tailored to this clip.")
    editing_tips: str = Field(description="Specific instructions on kinetic text, overlays, b-roll ideas, or hard cuts.")
    start_time: Optional[str] = Field(default=None, description="Start timestamp of the clip, e.g. '00:05:12.300'")
    end_time: Optional[str] = Field(default=None, description="End timestamp of the clip, e.g. '00:06:15.500'")
    target_takeaway: Optional[str] = Field(default=None, description="Main audience takeaway")
    visual_hook: Optional[str] = Field(default=None, description="Visual hook and b-roll guidance")


class WebinarAnalysisOutput(BaseModel):
    email_subject: str = Field(description="High-impact subject line for the follow-up email.")
    email_body_markdown: str = Field(description="The complete email body in Markdown, strictly following the three-part layout: The Hook, Key Transformative Insights (2-3 items), and Action Steps (exactly 3 items). Scripturally aligned with Christian values, engaging, and scannable.")
    candidate_quotes: list[str] = Field(description="Exactly 10 of the most powerful, actionable, and quotable statements taken from the transcript. Make them as close to verbatim as possible.")
    video_recommendations: list[VideoRecommendation] = Field(description="Exactly 3 distinct short-form video recommendations.")


def normalize_video_recommendation(rec: Any) -> Dict[str, Any]:
    """
    Ensures video recommendation dictionaries have populated start_time, end_time,
    and backwards-compatible keys (target_takeaway, visual_hook).
    """
    if hasattr(rec, "model_dump"):
        data = rec.model_dump()
    elif isinstance(rec, dict):
        data = dict(rec)
    else:
        return {}

    ts = data.get("timestamps") or ""
    start = data.get("start_time")
    end = data.get("end_time")

    if (not start or not end or start == "N/A" or end == "N/A") and ts:
        match = re.search(r'(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)\s*(?:-->|-|to)\s*(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)', ts)
        if match:
            start = match.group(1).strip()
            end = match.group(2).strip()
        else:
            delimiter = "-->" if "-->" in ts else ("-" if "-" in ts else None)
            if delimiter:
                parts = ts.split(delimiter)
                if len(parts) >= 2:
                    start = parts[0].strip()
                    end = parts[1].strip()

    data["start_time"] = start or "00:00:00"
    data["end_time"] = end or "00:01:00"

    # Mirror complementary fields for UI compatibility
    if not data.get("target_takeaway") and data.get("narrative_arc"):
        data["target_takeaway"] = data["narrative_arc"]
    if not data.get("narrative_arc") and data.get("target_takeaway"):
        data["narrative_arc"] = data["target_takeaway"]

    if not data.get("visual_hook") and data.get("editing_tips"):
        data["visual_hook"] = data["editing_tips"]
    if not data.get("editing_tips") and data.get("visual_hook"):
        data["editing_tips"] = data["visual_hook"]

    return data


# -------------------------------------------------------------
# Gemini Service Client
# -------------------------------------------------------------

class GeminiClient:
    def __init__(self):
        self.api_key = os.getenv("GEMINI_API_KEY", "")
        self.model = os.getenv("GEMINI_MODEL", "gemini-flash-lite-latest")
        
        self.client = None
        if self.api_key:
            self.client = genai.Client(api_key=self.api_key)            

    def is_configured(self) -> bool:
        return self.client is not None

    def _generate_sync(self, contents: str, config: types.GenerateContentConfig):
        return self.client.models.generate_content(
            model=self.model,
            contents=contents,
            config=config
        )

    async def run_pre_analysis(self, transcript_text: str) -> ClarificationStageOutput:
        """
        Runs Stage 1 of the workflow: parses the transcript and generates
        the proposed Big Idea, context clues, and 3 targeted clarification questions.
        """
        if not self.is_configured():
            raise ValueError("Gemini API key is not configured. Please set the GEMINI_API_KEY environment variable.")

        system_instruction = (
            "You are an expert copywriting, content strategy, and faith-based communications AI. "
            "Your objective is to read a sermon transcript and prepare for a follow-up email and video recommendation run. "
            "Identify the overarching Big Idea of the transcript. Pick out context clues, scriptural references, or missing slides. "
            "Formulate exactly 3 targeted clarification questions for the speaker following this framework: "
            "1. Context Clues: Ask about text discrepancies, scriptural citations, or slides. "
            "2. Overarching Anchor: Present the 'Big Idea' you identified and ask for confirmation/adjustment. "
            "3. Sign-off Personalization: Ask how they want to sign off (e.g., Pastor David)."
        )

        prompt = f"Here is the transcript:\n\n{transcript_text}"
        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json",
            response_schema=ClarificationStageOutput,
            temperature=0.2,
        )

        response = await asyncio.wait_for(
            asyncio.to_thread(self._generate_sync, prompt, config),
            timeout=75.0
        )
        return response.parsed

    async def run_generation(
        self, 
        transcript_text: str,
        big_idea: str,
        action_focus: str,
        clarification_answers: List[str],
        sign_off_name: str,
        episode_number: str = "7",
        google_meet_link: str = "https://meet.google.com/oyk-qxzx-jys",
        episode_date_time: str = "Tuesday, August 11th, 2026 at 8:00 PM WAT / 3 pm EST"
    ) -> WebinarAnalysisOutput:
        """
        Runs Stage 2 of the workflow: generates the scannable follow-up email,
        verbatim candidate quotes, and short-form video recommendations.
        """
        if not self.is_configured():
            raise ValueError("Gemini API key is not configured.")

        # Construct instruction incorporating user parameters
        system_instruction = (
            "You are an expert copywriter, media strategist, and faith-based communications leader. "
            "Your target audience is teenagers, university students, and young adults. "
            "Your task is to generate three components based on the sermon transcript, the validated Big Idea, "
            "the user's answers to your clarification questions, and specific template inputs.\n\n"
            
            "CONSTRAINTS FOR EMAIL FOLLOW-UP:\n"
            "- Tone: Spiritually grounded, engaging, scannable, using bolding and bullets.\n"
            "- Structural Layout:\n"
            "  1. The Hook: High-energy opening addressing the paradigm shift of the session.\n"
            "  2. Key Transformative Insights: 2 to 3 distilled theological or practical breakthroughs. Contrast bad mindsets with biblical reality.\n"
            "  3. Action Steps: Exactly 3 low-barrier micro-actions. No more, no less.\n"
            "- Personalization variables: Sign off with the provided name. Include a call to action to join the next episode "
            "using the provided date, time, and google meet link.\n\n"
            
            "CONSTRAINTS FOR VERBATIM QUOTES:\n"
            "- Identify exactly 10 powerful, standalone, actionable quotes from the transcript.\n"
            "- CRITICAL: The quotes must be copied verbatim (word-for-word) from the speaker's words in the transcript. "
            "Do not paraphrase, edit, or clean up grammar. Copy the exact phrase.\n\n"
            
            "CONSTRAINTS FOR VIDEO RECOMMENDATIONS:\n"
            "- Propose exactly 3 distinct video recommendations optimized for TikTok/Reels/Shorts (max 90 seconds).\n"
            "- Structure: Catchy title, accurate transcript timestamps, hook, narrative context contrasting secular mindset with biblical reality, "
            "practical action point, and visual/editing tips."
        )

        user_context = (
            f"Transcript Segment/Subtitle:\n[TRANSCRIPT START]\n{transcript_text[:60000]}\n[TRANSCRIPT END]\n\n"
            f"Validated Big Idea: {big_idea}\n"
            f"Action Steps Focus: {action_focus}\n"
            f"Clarification Answers:\n"
            f"1. Context/discrepancies: {clarification_answers[0] if len(clarification_answers) > 0 else 'N/A'}\n"
            f"2. Big Idea feedback: {clarification_answers[1] if len(clarification_answers) > 1 else 'N/A'}\n"
            f"3. General comments: {clarification_answers[2] if len(clarification_answers) > 2 else 'N/A'}\n"
            f"Sign-off Name: {sign_off_name}\n"
            f"Upcoming Episode: Episode {int(episode_number) + 1 if episode_number.isdigit() else 'Next'}\n"
            f"Upcoming Date/Time: {episode_date_time}\n"
            f"Upcoming Meet Link: {google_meet_link}"
        )

        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json",
            response_schema=WebinarAnalysisOutput,
            temperature=0.3,
        )

        response = await asyncio.wait_for(
            asyncio.to_thread(self._generate_sync, user_context, config),
            timeout=85.0
        )
        parsed = response.parsed

        # Normalize video recommendations
        if parsed and parsed.video_recommendations:
            normalized_recs = []
            for rec in parsed.video_recommendations:
                norm_dict = normalize_video_recommendation(rec)
                normalized_recs.append(VideoRecommendation(**norm_dict))
            parsed.video_recommendations = normalized_recs

        return parsed

    async def regenerate_quotes(
        self,
        transcript_text: str,
        big_idea: str,
        action_focus: str,
        clarification_answers: List[str]
    ) -> List[str]:
        """
        Regenerates exactly 10 candidate quotes from the transcript using a higher temperature.
        """
        if not self.is_configured():
            raise ValueError("Gemini API key is not configured.")

        system_instruction = (
            "You are an expert faith-based communications leader and copywriter.\n"
            "Your objective is to identify exactly 10 powerful, standalone, actionable quotes from the transcript.\n"
            "CRITICAL: The quotes must be copied verbatim (word-for-word) from the speaker's words in the transcript. "
            "Do not paraphrase, edit, or clean up grammar. Copy the exact phrase.\n"
        )

        user_context = (
            f"Transcript Segment/Subtitle:\n[TRANSCRIPT START]\n{transcript_text[:60000]}\n[TRANSCRIPT END]\n\n"
            f"Validated Big Idea: {big_idea}\n"
            f"Action Steps Focus: {action_focus}\n"
            f"Clarification Answers:\n"
            f"1. Context/discrepancies: {clarification_answers[0] if len(clarification_answers) > 0 else 'N/A'}\n"
            f"2. Big Idea feedback: {clarification_answers[1] if len(clarification_answers) > 1 else 'N/A'}\n"
            f"3. General comments: {clarification_answers[2] if len(clarification_answers) > 2 else 'N/A'}\n"
        )

        class QuotesRegenOutput(BaseModel):
            candidate_quotes: list[str] = Field(description="Exactly 10 of the most powerful, actionable, and quotable statements taken from the transcript. Make them as close to verbatim as possible.")

        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json",
            response_schema=QuotesRegenOutput,
            temperature=0.7,  # slightly higher temperature for fresh variety
        )

        response = await asyncio.wait_for(
            asyncio.to_thread(self._generate_sync, user_context, config),
            timeout=75.0
        )
        return response.parsed.candidate_quotes

    async def regenerate_videos(
        self,
        transcript_text: str,
        big_idea: str,
        action_focus: str,
        clarification_answers: List[str]
    ) -> List[Dict[str, Any]]:
        """
        Regenerates exactly 3 video clip recommendations from the transcript using a higher temperature.
        Returns normalized recommendation dictionaries with start_time and end_time.
        """
        if not self.is_configured():
            raise ValueError("Gemini API key is not configured.")

        system_instruction = (
            "You are an expert media strategist and copywriter.\n"
            "Propose exactly 3 distinct video recommendations optimized for TikTok/Reels/Shorts (max 90 seconds).\n"
            "Structure: Catchy title, accurate transcript timestamps, hook, narrative context contrasting secular mindset with biblical reality, "
            "practical action point, and visual/editing tips."
        )

        user_context = (
            f"Transcript Segment/Subtitle:\n[TRANSCRIPT START]\n{transcript_text[:60000]}\n[TRANSCRIPT END]\n\n"
            f"Validated Big Idea: {big_idea}\n"
            f"Action Steps Focus: {action_focus}\n"
            f"Clarification Answers:\n"
            f"1. Context/discrepancies: {clarification_answers[0] if len(clarification_answers) > 0 else 'N/A'}\n"
            f"2. Big Idea feedback: {clarification_answers[1] if len(clarification_answers) > 1 else 'N/A'}\n"
            f"3. General comments: {clarification_answers[2] if len(clarification_answers) > 2 else 'N/A'}\n"
        )

        class VideosRegenOutput(BaseModel):
            video_recommendations: list[VideoRecommendation] = Field(description="Exactly 3 distinct short-form video recommendations.")

        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json",
            response_schema=VideosRegenOutput,
            temperature=0.7,
        )

        response = await asyncio.wait_for(
            asyncio.to_thread(self._generate_sync, user_context, config),
            timeout=75.0
        )
        raw_recs = response.parsed.video_recommendations
        return [normalize_video_recommendation(rec) for rec in raw_recs]
