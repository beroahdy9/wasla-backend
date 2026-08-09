# WASLA Backend

## Install

```bash
cd backend
npm install
```

## Configure environment

Copy `.env.example` to `.env` and set:

```env
PORT=5000
YOUTUBE_API_KEY=your_youtube_api_key_here
LIVE_CHECK_INTERVAL_MINUTES=5
CORS_ORIGIN=http://localhost:3000,http://localhost:8080
```

## Run

```bash
npm run dev
```

## Endpoints

- `GET /health`
- `POST /live/check`
- `POST /live/check-many`
