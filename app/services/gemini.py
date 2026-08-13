import os
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field
from google import genai
from google.genai import types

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


class WebinarAnalysisOutput(BaseModel):
    email_subject: str = Field(description="High-impact subject line for the follow-up email.")
    email_body_markdown: str = Field(description="The complete email body in Markdown, strictly following the three-part layout: The Hook, Key Transformative Insights (2-3 items), and Action Steps (exactly 3 items). Scripturally aligned with Christian values, engaging, and scannable.")
    candidate_quotes: list[str] = Field(description="Exactly 10 of the most powerful, actionable, and quotable statements taken from the transcript. Make them as close to verbatim as possible.")
    video_recommendations: list[VideoRecommendation] = Field(description="Exactly 3 distinct short-form video recommendations.")


# -------------------------------------------------------------
# Gemini Service Client
# -------------------------------------------------------------

class GeminiClient:
    def __init__(self):
        self.api_key = os.getenv("GEMINI_API_KEY", "")
        self.model = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")
        
        self.client = None
        if self.api_key:
            self.client = genai.Client(api_key=self.api_key)            

    def is_configured(self) -> bool:
        return self.client is not None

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

        response = self.client.models.generate_content(
            model=self.model,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                response_mime_type="application/json",
                response_schema=ClarificationStageOutput,
                temperature=0.2,
            )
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

        response = self.client.models.generate_content(
            model=self.model,
            contents=user_context,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                response_mime_type="application/json",
                response_schema=WebinarAnalysisOutput,
                temperature=0.3,
            )
        )
        return response.parsed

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

        response = self.client.models.generate_content(
            model=self.model,
            contents=user_context,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                response_mime_type="application/json",
                response_schema=QuotesRegenOutput,
                temperature=0.7,  # slightly higher temperature for fresh variety
            )
        )
        return response.parsed.candidate_quotes

    async def regenerate_videos(
        self,
        transcript_text: str,
        big_idea: str,
        action_focus: str,
        clarification_answers: List[str]
    ) -> List[VideoRecommendation]:
        """
        Regenerates exactly 3 video clip recommendations from the transcript using a higher temperature.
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

        response = self.client.models.generate_content(
            model=self.model,
            contents=user_context,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                response_mime_type="application/json",
                response_schema=VideosRegenOutput,
                temperature=0.7,
            )
        )
        return response.parsed.video_recommendations
