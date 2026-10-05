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
    Uses fast exact substring span matching, falling back to sliding window fuzzy search.
    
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

    # Pre-clean segments once to avoid thousands of repeated regex operations
    cleaned_segs = [clean_text(seg.get("text", "")) for seg in segments]
    
    # Track segment character spans in the joined text
    seg_spans = []
    current_pos = 0
    for s_txt in cleaned_segs:
        start_char = current_pos
        end_char = current_pos + len(s_txt)
        seg_spans.append((start_char, end_char))
        current_pos = end_char + 1  # account for joining space
        
    cleaned_full_transcript = " ".join(cleaned_segs)
    
    # 1. Fast Path: Exact Substring Match in the unified transcript
    idx = cleaned_full_transcript.find(cleaned_quote)
    if idx != -1:
        match_end = idx + len(cleaned_quote)
        start_seg_idx = 0
        end_seg_idx = len(segments) - 1
        
        # Locate matching start segment
        for s_idx, (s_char, e_char) in enumerate(seg_spans):
            if s_char <= idx <= e_char or (s_idx < len(seg_spans) - 1 and e_char < idx < seg_spans[s_idx + 1][0]):
                start_seg_idx = s_idx
                break
                
        # Locate matching end segment
        for s_idx, (s_char, e_char) in enumerate(seg_spans):
            if s_char <= match_end <= e_char:
                end_seg_idx = s_idx
                break
            elif match_end < s_char:
                end_seg_idx = max(start_seg_idx, s_idx - 1)
                break
                
        matched_text = " ".join([segments[k]["text"] for k in range(start_seg_idx, end_seg_idx + 1)])
        return {
            "quote": quote,
            "verbatim": True,
            "score": 100.0,
            "matched_text": matched_text,
            "start_time": segments[start_seg_idx]["start"],
            "end_time": segments[end_seg_idx]["end"]
        }

    # 2. Sliding Window fuzzy search with length-based candidate pruning
    best_score = 0.0
    best_start_idx = 0
    best_end_idx = 0
    best_matched_text = ""
    quote_len = len(cleaned_quote)
    max_window_size = min(10, len(segments))
    
    for i in range(len(segments)):
        for w in range(1, max_window_size + 1):
            if i + w > len(segments):
                break
                
            window_clean = " ".join(cleaned_segs[i:i + w])
            w_len = len(window_clean)
            
            # Prune windows that are far too short or far too long
            if w_len < quote_len * 0.5 or w_len > quote_len * 1.6:
                continue
                
            score = fuzz.ratio(cleaned_quote, window_clean)
            token_score = fuzz.token_set_ratio(cleaned_quote, window_clean)
            final_score = (score * 0.4) + (token_score * 0.6)
            
            if final_score > best_score:
                best_score = final_score
                best_start_idx = i
                best_end_idx = i + w - 1
                best_matched_text = " ".join([segments[k]["text"] for k in range(i, i + w)])
                
            if best_score >= 98.0:
                break
        if best_score >= 98.0:
            break
            
    is_verbatim = best_score >= threshold
    
    return {
        "quote": quote,
        "verbatim": is_verbatim,
        "score": round(best_score, 1),
        "matched_text": best_matched_text,
        "start_time": segments[best_start_idx]["start"] if segments else None,
        "end_time": segments[best_end_idx]["end"] if segments else None
    }
