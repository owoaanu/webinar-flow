import re
from typing import List, Dict, Any, Optional
from rapidfuzz import fuzz

def clean_text(text: str) -> str:
    """
    Normalizes text for robust comparison.
    - Converts to lowercase
    - Normalizes smart quotes and apostrophes
    - Removes punctuation and HTML tags
    - Collapses consecutive whitespace
    """
    if not text:
        return ""
    # Strip HTML tags
    text = re.sub(r'<[^>]+>', '', text)
    # Normalize quotes
    text = text.replace('“', '"').replace('”', '"').replace('‘', "'").replace('’', "'")
    text = text.lower()
    # Remove punctuation except letters, numbers, and basic spaces
    text = re.sub(r"[^\w\s]", "", text)
    # Collapse whitespace
    text = " ".join(text.split())
    return text

def parse_subtitles(content: str) -> List[Dict[str, Any]]:
    """
    Parses WebVTT, SRT, or plain text into a structured list of segments with timestamps.
    Returns: List of dicts, e.g. [{"start": "00:01:23.450", "end": "00:01:25.100", "text": "..."}]
    """
    # Detect if VTT or SRT
    lines = content.splitlines()
    segments = []
    
    # Simple regex for VTT/SRT timestamp lines: e.g. "00:01:50.880 --> 00:01:56.600"
    timestamp_pattern = re.compile(r'(\d{2}:\d{2}:\d{2}[.,]\d{3})\s+-->\s+(\d{2}:\d{2}:\d{2}[.,]\d{3})')
    
    current_start = None
    current_end = None
    current_text_lines = []
    
    for line in lines:
        line_str = line.strip()
        if not line_str:
            if current_start and current_text_lines:
                segments.append({
                    "start": current_start,
                    "end": current_end,
                    "text": " ".join(current_text_lines)
                })
                current_start = None
                current_end = None
                current_text_lines = []
            continue
            
        # Check if WebVTT header or SRT line numbers
        if line_str == "WEBVTT" or line_str.startswith("Kind:") or line_str.startswith("Language:"):
            continue
        if line_str.isdigit():
            # Likely SRT index line, skip it
            continue
            
        match = timestamp_pattern.match(line_str)
        if match:
            # If we had a previous segment, save it
            if current_start and current_text_lines:
                segments.append({
                    "start": current_start,
                    "end": current_end,
                    "text": " ".join(current_text_lines)
                })
                current_text_lines = []
            # Normalize timestamp comma to period (SRT uses comma, VTT uses period)
            current_start = match.group(1).replace(',', '.')
            current_end = match.group(2).replace(',', '.')
        else:
            if current_start:
                # Clean text of tags inside subtitles
                clean_line = re.sub(r'<[^>]+>', '', line_str)
                current_text_lines.append(clean_line)
            else:
                # It's plain text without timestamps (e.g., a .txt transcript)
                # We treat each non-empty line as a segment with null timestamps
                segments.append({
                    "start": None,
                    "end": None,
                    "text": line_str
                })
                
    # Add the last segment if any
    if current_start and current_text_lines:
        segments.append({
            "start": current_start,
            "end": current_end,
            "text": " ".join(current_text_lines)
        })
        
    return [seg for seg in segments if seg["text"].strip()]

def verify_quote(quote: str, segments: List[Dict[str, Any]], threshold: float = 85.0) -> Dict[str, Any]:
    """
    Verifies if a proposed quote is verbatim in the transcript segments.
    Uses sliding window to identify matched segments and timestamps.
    
    Returns:
        {
            "quote": str (original input quote),
            "verbatim": bool (whether it meets the threshold & matching criteria),
            "score": float (similarity score, 0-100),
            "matched_text": str (the actual text in the transcript),
            "start_time": str or None,
            "end_time": str or None
        }
    """
    cleaned_quote = clean_text(quote)
    if not cleaned_quote or not segments:
        return {
            "quote": quote,
            "verbatim": False,
            "score": 0.0,
            "matched_text": "",
            "start_time": None,
            "end_time": None
        }

    # 1. Quick Check: Is it an exact substring in the combined transcript?
    full_transcript = " ".join([seg["text"] for seg in segments])
    cleaned_full_transcript = clean_text(full_transcript)
    
    exact_match = cleaned_quote in cleaned_full_transcript
    
    # 2. Sliding Window search to find exact timestamps and text context
    best_score = 0.0
    best_start_idx = 0
    best_end_idx = 0
    best_matched_text = ""
    
    # Estimate window size (number of words in quote)
    quote_word_count = len(cleaned_quote.split())
    
    # We will slide a window of segments.
    # A single quote could span 1 to 5 segments usually.
    max_window_size = min(10, len(segments))
    
    for i in range(len(segments)):
        for w in range(1, max_window_size + 1):
            if i + w > len(segments):
                break
                
            window_segs = segments[i:i+w]
            window_text = " ".join([s["text"] for s in window_segs])
            cleaned_window_text = clean_text(window_text)
            
            # Simple ratio comparison
            score = fuzz.ratio(cleaned_quote, cleaned_window_text)
            
            # Token set ratio handles subsets well if the quote is slightly shorter than the segment
            token_score = fuzz.token_set_ratio(cleaned_quote, cleaned_window_text)
            
            # Combine scores to get a robust match metric
            # If the quote is fully contained inside the window, token_set_ratio is 100.
            # But we also want to make sure the lengths align, so ratio helps penalize oversized windows.
            final_score = (score * 0.4) + (token_score * 0.6)
            
            if exact_match and (cleaned_quote in cleaned_window_text):
                # Boost score to 100 if we found the exact substring match
                final_score = 100.0
                
            if final_score > best_score:
                best_score = final_score
                best_start_idx = i
                best_end_idx = i + w - 1
                best_matched_text = window_text
                
            if final_score == 100.0:
                # Can stop early for perfect matches
                break
        if best_score == 100.0:
            break
            
    is_verbatim = best_score >= threshold
    
    start_time = segments[best_start_idx]["start"]
    end_time = segments[best_end_idx]["end"]
    
    return {
        "quote": quote,
        "verbatim": is_verbatim,
        "score": round(best_score, 1),
        "matched_text": best_matched_text,
        "start_time": start_time,
        "end_time": end_time
    }
