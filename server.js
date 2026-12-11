// Servidor de salas do Anime Rift Royale (relay de estado e acertos).
// Uso: npm install ws && node server.js   (porta padrão 8080)
const { WebSocketServer } = require('ws');
const wss = new WebSocketServer({ port: process.env.PORT || 8080 });
const rooms = new Map();
let nid = 1;

function leave(ws) {
  const r = rooms.get(ws.room);
  if (!r) return;
  r.delete(ws.id);
  for (const o of r.values()) o.ws.send(JSON.stringify({ t: 'leave', id: ws.id }));
  if (!r.size) rooms.delete(ws.room);
  ws.room = null;
}

wss.on('connection', ws => {
  ws.id = 'p' + nid++;
  ws.room = null;
  ws.send(JSON.stringify({ t: 'hello', id: ws.id }));
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'join') {
      if (ws.room) leave(ws);
      const code = String(m.code || 'SALA1').slice(0, 8);
      let r = rooms.get(code); if (!r) { r = new Map(); rooms.set(code, r); }
      if (r.size >= 20) { ws.send(JSON.stringify({ t: 'full' })); return; }
      const info = { id: ws.id, name: String(m.name || 'Jogador').slice(0, 16), ch: Number(m.ch) | 0 };
      ws.send(JSON.stringify({ t: 'roster', players: [...r.values()].map(x => x.info) }));
      for (const o of r.values()) o.ws.send(JSON.stringify({ t: 'join', ...info }));
      r.set(ws.id, { ws, info });
      ws.room = code;
    } else if (m.t === 'st' && ws.room) {
      const r = rooms.get(ws.room); if (!r) return;
      const out = JSON.stringify({ t: 'st', id: ws.id, st: m.st });
      for (const o of r.values()) if (o.ws !== ws) o.ws.send(out);
    } else if (m.t === 'hit' && ws.room) {
      const r = rooms.get(ws.room); const tg = r && r.get(m.to);
      const d = Number(m.d);
      if (tg && d > 0 && d < 500) tg.ws.send(JSON.stringify({ t: 'hit', d }));
    }
  });
  ws.on('close', () => leave(ws));
});
console.log('Servidor ouvindo na porta', process.env.PORT || 8080);
