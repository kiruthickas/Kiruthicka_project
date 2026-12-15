# EcoSort AI - Garbage Classification (Sequential CNN + FastAPI)

This project classifies garbage images into 6 categories using a trained **Sequential CNN** model (`model.h5`) and provides recycling recommendations.

## Categories
- Cardboard
- Glass
- Metal
- Paper
- Plastic
- Trash

## Project Structure
- `index.html` - Home page
- `how-it-works.html` - How the system works
- `upload.html` - Upload image and get prediction
- `app.js` - Frontend logic (calls FastAPI)
- `styles.css` - Styles
- `backend/main.py` - FastAPI backend (loads `model.h5`)
- `backend/model.h5` - Trained Sequential CNN model
- `backend/.env` - Backend environment config (**do not commit secrets**)

## Run Backend (FastAPI)
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Backend will run at: `http://127.0.0.1:8000`

## Run Frontend
### Option 1 (simple)
Open `index.html` in your browser.

### Option 2 (recommended)
```bash
# from project root
python -m http.server 5500
```
Then open: `http://127.0.0.1:5500/index.html`

## .env (Where to store it)
Store the environment file here:
- `backend/.env` (actual config used by backend)
- `backend/.env.example` (template to commit/share)

The `.env` file is ignored by git (see `.gitignore`), so secrets/configs are not pushed to GitHub.

## Important Note (Class Order)
The model predicts 6 classes, but class names depend on training label order.  
Check/update `CLASS_NAMES` in `backend/.env` to match your training order exactly.
