# Truvelix AI — Capstone Starter

A responsive HTML/CSS/Vanilla JavaScript frontend with a Python FastAPI backend starter for evidence-led news-claim investigation.

## Included
- Three-colour visual palette: Mocha Brown `#6F4E37`, Platinum Silver `#E5E4E2`, Pale Lavender `#E6E0F0`
- Paste-text analysis interface
- Results report with claims, sources, explanations, and limitations
- Local browser history (up to 20 reports)
- Google Fact Check Tools API integration (optional)
- GNews related-article integration (optional)
- Optional local Ollama model integration
- Demo fallback when the backend is unavailable
- Responsive mobile layout

## Important limitations
- This is a starter prototype, not a production fact-checking service.
- URL extraction is deliberately disabled in the backend. Safely fetching arbitrary URLs requires SSRF protections, redirect validation, and reliable article extraction. The UI marks URL analysis unavailable; paste article text instead.
- Google Fact Check results are previously published reviews, not independent proof that a claim is true or false.
- GNews results are related reporting, not fact-check verdicts.
- The LLM is optional and may be wrong. Always review original sources.
- The backend's basic claim splitting is a baseline and should be improved for a serious project.
- CORS is open for local development. Restrict it before deployment.
- History is saved in localStorage on the current browser/device, not in a secure cloud account.

## 1. Requirements
- Python 3.10+
- A modern browser
- Optional: Ollama installed locally for AI-generated explanations
- Optional API keys for Google Fact Check Tools and GNews

## 2. Configure the backend

Open a terminal in the `backend` folder.

### Windows PowerShell
```powershell
python -m venv .venv
.\\.venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

Set API keys as environment variables in the same PowerShell session if you want live source search:
```powershell
$env:GOOGLE_FACT_CHECK_API_KEY="YOUR_GOOGLE_API_KEY"
$env:GNEWS_API_KEY="YOUR_GNEWS_API_KEY"
```

Run the API:
```powershell
uvicorn main:app --reload
```

API docs: http://127.0.0.1:8000/docs  
Health check: http://127.0.0.1:8000/api/health

### macOS/Linux
```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
export GOOGLE_FACT_CHECK_API_KEY="YOUR_GOOGLE_API_KEY"
export GNEWS_API_KEY="YOUR_GNEWS_API_KEY"
uvicorn main:app --reload
```

The example `.env` file documents the settings, but this minimal starter does not automatically load `.env`. Export the variables in your terminal, or install `python-dotenv` and add `from dotenv import load_dotenv; load_dotenv()` before reading environment variables.

## 3. Optional local AI with Ollama
Install Ollama from https://ollama.com/ and download a compatible model, for example:
```bash
ollama pull qwen2.5:3b
```
Keep Ollama running. The backend defaults to `http://localhost:11434/api/generate` and model `qwen2.5:3b`. Performance depends on your computer.

If Ollama is not installed, the backend returns a conservative baseline report rather than pretending the claim has been verified.

## 4. Run the frontend
With the backend running, open a second terminal in the project root and run:
```bash
python -m http.server 5500
```
Open http://127.0.0.1:5500. The frontend connects to the API on the same host at port 8000. If your API runs elsewhere, set `window.TRUVELIX_API_BASE` before `app.js` in `index.html`, for example:

```html
<script>window.TRUVELIX_API_BASE = "http://127.0.0.1:8000";</script>
<script src="app.js"></script>
```

You can also open `index.html` directly, but using a local HTTP server is recommended. If the backend is not running, the UI shows a clearly labelled demo report.

## 5. API configuration
- Google Fact Check Tools API docs: https://developers.google.com/fact-check/tools/api
- GNews: https://gnews.io/
- FastAPI: https://fastapi.tiangolo.com/
- Ollama: https://ollama.com/

Do not put API keys in `app.js` or any frontend file. Keep secrets in backend environment variables.

## Next steps for a stronger capstone
1. Add safe URL extraction with SSRF protection and domain/redirect validation before enabling URL analysis.
2. Improve claim extraction and exact-match fact-check relevance.
3. Add a proper source relevance and freshness assessment.
4. Add tests, rate limiting, logging, and restricted CORS.
5. Add Supabase authentication and server-side report storage if needed.
6. Evaluate against a labelled dataset; do not claim accuracy without measurement.
