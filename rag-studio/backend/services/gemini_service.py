import config


def generate(prompt):
    """Call Gemini. Returns (text, usage). Raises with a clear message on failure."""
    if not config.GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is missing. Add it to backend/.env and restart Flask.")
    from google import genai
    client = genai.Client(api_key=config.GEMINI_API_KEY)
    response = client.models.generate_content(model=config.GEMINI_MODEL, contents=prompt)
    u = getattr(response, "usage_metadata", None)
    usage = {
        "prompt_tokens": getattr(u, "prompt_token_count", None),
        "output_tokens": getattr(u, "candidates_token_count", None),
        "total_tokens": getattr(u, "total_token_count", None),
    }
    return (response.text or "").strip(), usage
