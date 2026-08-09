const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;
const LIVE_CHECK_INTERVAL_MINUTES = Number(process.env.LIVE_CHECK_INTERVAL_MINUTES || 5);
const CORS_ORIGIN = (process.env.CORS_ORIGIN || '').split(',').map((item) => item.trim()).filter(Boolean);

app.use(express.json());
app.use(
  cors({
    origin: CORS_ORIGIN.length ? CORS_ORIGIN : true,
    credentials: true,
  }),
);

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'wasla-backend' });
});

app.post('/live/check', async (req, res) => {
  try {
    const channelId = String(req.body?.channelId || '').trim();

    if (!channelId) {
      return res.status(400).json({ error: 'channelId is required' });
    }

    if (!YOUTUBE_API_KEY) {
      return res.status(500).json({ error: 'YOUTUBE_API_KEY is not configured' });
    }

    const searchUrl = 'https://www.googleapis.com/youtube/v3/search';
    const searchResponse = await axios.get(searchUrl, {
      params: {
        part: 'snippet',
        channelId,
        eventType: 'live',
        type: 'video',
        maxResults: 1,
        key: YOUTUBE_API_KEY,
      },
    });

    const item = searchResponse.data?.items?.[0];
    if (!item?.id?.videoId) {
      return res.json({
        isLive: false,
        videoId: null,
        title: null,
        thumbnail: null,
        viewerCount: null,
        startedAt: null,
        scheduledStartAt: null,
        channelId,
        status: 'offline',
      });
    }

    const videoId = item.id.videoId;
    const videoResponse = await axios.get('https://www.googleapis.com/youtube/v3/videos', {
      params: {
        part: 'snippet,statistics,liveStreamingDetails',
        id: videoId,
        key: YOUTUBE_API_KEY,
      },
    });

    const video = videoResponse.data?.items?.[0];
    const snippet = video?.snippet || {};
    const stats = video?.statistics || {};
    const liveDetails = video?.liveStreamingDetails || {};
    const isLive = String(snippet.liveBroadcastContent || '').toLowerCase() === 'live';

    return res.json({
      isLive,
      videoId,
      title: snippet.title || null,
      thumbnail: snippet.thumbnails?.high?.url || snippet.thumbnails?.medium?.url || null,
      viewerCount: stats.viewCount ? Number(stats.viewCount) : null,
      startedAt: liveDetails.actualStartTime || snippet.publishedAt || null,
      scheduledStartAt: liveDetails.scheduledStartTime || null,
      channelId,
      channelTitle: snippet.channelTitle || null,
      status: isLive ? 'live' : 'offline',
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Live check failed:', error.message);
    return res.status(502).json({
      error: 'تعذر تحميل البث حاليًا، حاول مرة أخرى.',
      details: error.message,
    });
  }
});

app.post('/live/check-many', async (req, res) => {
  try {
    const channelIds = Array.isArray(req.body?.channelIds) ? req.body.channelIds : [];
    if (!channelIds.length) {
      return res.status(400).json({ error: 'channelIds array is required' });
    }

    const results = [];
    for (const channelId of channelIds) {
      const response = await axios.post(`${req.protocol}://${req.get('host')}/live/check`, { channelId });
      results.push(response.data);
    }

    return res.json({ results, checkedAt: new Date().toISOString() });
  } catch (error) {
    console.error('Batch live check failed:', error.message);
    return res.status(502).json({ error: 'تعذر تحميل حالة البث حاليًا.', details: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`WASLA backend running on port ${PORT}`);
  console.log(`Live check interval: ${LIVE_CHECK_INTERVAL_MINUTES} minutes`);
});
