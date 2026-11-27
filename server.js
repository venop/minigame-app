const path = require('path');
const express = require('express');
const { Game, GameError } = require('./src/game');

const PORT = Number(process.env.PORT) || 3000;
const GM_ENABLED = process.env.GM_ENABLED === 'true';
const GACHA_DELAY_MS = process.env.GACHA_DELAY_MS !== undefined ? Number(process.env.GACHA_DELAY_MS) : 300;

const game = new Game({ gachaDelayMs: GACHA_DELAY_MS });
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const ok = (res, result) => res.json({ result, state: game.getState() });
const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    next(err);
  }
};
const body = (req) => (req.body && typeof req.body === 'object' ? req.body : {});

app.get('/api/config', (req, res) => {
  res.json({ gmEnabled: GM_ENABLED });
});

app.get('/api/state', (req, res) => {
  res.json(game.getState());
});

app.post('/api/gacha', handle(async (req, res) => {
  const result = await game.gacha(body(req).count);
  ok(res, result);
}));

app.post('/api/enhance', handle(async (req, res) => {
  ok(res, game.enhance(body(req).itemId));
}));

app.post('/api/sell', handle(async (req, res) => {
  ok(res, game.sell(body(req).itemId));
}));

// ---- GM (QA용) ----
const gm = express.Router();
gm.use((req, res, next) => {
  if (!GM_ENABLED) return res.status(404).json({ error: 'NOT_FOUND' });
  next();
});
gm.post('/reset', (req, res) => {
  game.reset();
  ok(res, { reset: true });
});
gm.post('/give', (req, res) => {
  ok(res, game.give(body(req)));
});
gm.post('/seed', (req, res) => {
  const { seed } = body(req);
  const valid = (typeof seed === 'number' && Number.isFinite(seed)) || (typeof seed === 'string' && seed.length > 0);
  if (!valid) throw new GameError('INVALID_SEED');
  game.setSeed(seed);
  ok(res, { seed });
});
gm.post('/set-pity', (req, res) => {
  ok(res, game.setPity(body(req).count));
});
app.use('/api/gm', gm);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'NOT_FOUND' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof GameError) return res.status(400).json({ error: err.code });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'INVALID_REQUEST' });
  console.error(err);
  res.status(500).json({ error: 'INTERNAL_ERROR' });
});

app.listen(PORT, () => {
  console.log(`minigame-app listening on http://localhost:${PORT} (GM ${GM_ENABLED ? 'enabled' : 'disabled'})`);
});
