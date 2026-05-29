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

必要に応じて以下の環境変数を設定できます。

- `CORS_ALLOW_ORIGINS`: カンマ区切りの許可オリジン（既定: `http://localhost:3000,http://127.0.0.1:3000,http://localhost:3100,http://127.0.0.1:3100`）
- `MAX_UPLOAD_BYTES`: 1ファイルあたりの最大アップロードサイズ（既定: `10485760` = 10MB）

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
