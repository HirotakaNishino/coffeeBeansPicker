# coffeeBeansPicker

コーヒー生豆の画像・動画から正常豆と欠点豆を判定するMVPです。

## 構成

- `frontend/`: Next.js + TypeScript のUI
- `backend/`: FastAPI のモック判定API

## 起動

### Backend

```bash
cd backend
python3 -m pip install -r requirements.txt
python3 -m uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

フロントエンドは既定で `http://localhost:8000` のバックエンドを参照します。

## Docker

```bash
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:8000`
