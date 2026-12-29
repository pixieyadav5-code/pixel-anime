import type { IncomingMessage, ServerResponse } from 'node:http';

interface PlayerPresence {
  playerId: string;
  name: string;
  friendCode: string;
  lastSeen: number;
}

interface RoomPlayer {
  playerId: string;
  name: string;
  team: 'red' | 'blue';
  score: number;
  roundIndex: number;
  finished: boolean;
  isBot?: boolean;
}

interface RoomState {
  code: string;
  kind: '1v1' | 'team';
  hostId: string;
  target: 'anime' | 'character';
  mode: 'pixel' | 'pixelate' | 'clues' | 'wordle';
  levelId: string;
  seedBase: number;
  roundIds: number[];
  status: 'waiting' | 'playing' | 'finished';
  players: RoomPlayer[];
  createdAt: number;
}

interface InviteItem {
  id: string;
  fromId: string;
  fromName: string;
  roomCode: string;
  kind: '1v1' | 'team';
  createdAt: number;
}

const presenceById = new Map<string, PlayerPresence>();
const codeToPlayerId = new Map<string, string>();
const rooms = new Map<string, RoomState>();
const invitesByTarget = new Map<string, InviteItem[]>();
const matchQueue: Array<{
  playerId: string;
  name: string;
  target: 'anime' | 'character';
  mode: 'pixel' | 'pixelate' | 'clues' | 'wordle';
  levelId: string;
  joinedAt: number;
  matchedRoomCode?: string;
}> = [];

function genCode(len: number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.end(JSON.stringify(payload));
}

export async function handleMultiplayerRequest(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void
) {
  if (!req.url || !req.url.startsWith('/api/mp/')) {
    return next();
  }

  const url = new URL(req.url, 'http://localhost');
  const route = url.pathname.replace('/api/mp/', '');
  const now = Date.now();

  // Clean stale queue entries (> 30s)
  for (let i = matchQueue.length - 1; i >= 0; i--) {
    if (now - matchQueue[i].joinedAt > 30000) {
      matchQueue.splice(i, 1);
    }
  }

  if (route === 'heartbeat' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const playerId = String(body.playerId || '');
    const name = String(body.name || 'Otaku');
    const friendCode = String(body.friendCode || '').toUpperCase();
    if (playerId && friendCode) {
      presenceById.set(playerId, { playerId, name, friendCode, lastSeen: now });
      codeToPlayerId.set(friendCode, playerId);
    }
    const pendingInvites = (invitesByTarget.get(playerId) || []).filter(
      (inv) => now - inv.createdAt < 60000
    );
    invitesByTarget.set(playerId, pendingInvites);
    return sendJson(res, 200, { ok: true, invites: pendingInvites });
  }

  if (route === 'friend-lookup' && req.method === 'GET') {
    const code = (url.searchParams.get('code') || '').trim().toUpperCase();
    const pid = codeToPlayerId.get(code);
    if (!pid) {
      return sendJson(res, 200, {
        found: false,
        code,
        name: `Player_${code}`,
        online: false,
      });
    }
    const p = presenceById.get(pid);
    return sendJson(res, 200, {
      found: true,
      playerId: pid,
      code,
      name: p?.name || `Player_${code}`,
      online: Boolean(p && now - p.lastSeen < 15000),
    });
  }

  if (route === 'friends-status' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const codes = Array.isArray(body.codes) ? body.codes.map(String) : [];
    const statuses: Record<string, { online: boolean; name?: string; playerId?: string }> = {};
    for (const c of codes) {
      const upper = c.toUpperCase();
      const pid = codeToPlayerId.get(upper);
      const p = pid ? presenceById.get(pid) : undefined;
      statuses[upper] = {
        online: Boolean(p && now - p.lastSeen < 15000),
        name: p?.name,
        playerId: pid,
      };
    }
    return sendJson(res, 200, { statuses });
  }

  if (route === 'invite' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const targetCode = String(body.targetCode || '').toUpperCase();
    const targetPid = codeToPlayerId.get(targetCode);
    if (!targetPid) {
      return sendJson(res, 404, { ok: false, error: 'Friend is offline or code not active yet.' });
    }
    const list = invitesByTarget.get(targetPid) || [];
    list.push({
      id: genCode(6),
      fromId: String(body.fromId || ''),
      fromName: String(body.fromName || 'Friend'),
      roomCode: String(body.roomCode || ''),
      kind: body.kind === 'team' ? 'team' : '1v1',
      createdAt: now,
    });
    invitesByTarget.set(targetPid, list);
    return sendJson(res, 200, { ok: true });
  }

  if (route === 'invite/dismiss' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const playerId = String(body.playerId || '');
    const inviteId = String(body.inviteId || '');
    const list = (invitesByTarget.get(playerId) || []).filter((i) => i.id !== inviteId);
    invitesByTarget.set(playerId, list);
    return sendJson(res, 200, { ok: true });
  }

  if (route === 'room/create' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const code = genCode(4);
    const hostId = String(body.playerId || genCode(8));
    const hostName = String(body.name || 'Host');
    const roundIds = Array.isArray(body.roundIds) ? body.roundIds.map(Number) : [];
    const room: RoomState = {
      code,
      kind: body.kind === 'team' ? 'team' : '1v1',
      hostId,
      target: body.target === 'character' ? 'character' : 'anime',
      mode: body.mode === 'pixel' ? 'pixel' : 'pixelate',
      levelId: String(body.levelId || 'newbie'),
      seedBase: Number(body.seedBase) || Math.floor(Math.random() * 10000),
      roundIds,
      status: body.autoStart ? 'playing' : 'waiting',
      players: [
        {
          playerId: hostId,
          name: hostName,
          team: 'red',
          score: 0,
          roundIndex: 0,
          finished: false,
        },
      ],
      createdAt: now,
    };
    rooms.set(code, room);
    return sendJson(res, 200, { ok: true, room });
  }

  if (route === 'room/join' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const code = String(body.roomCode || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      return sendJson(res, 404, { ok: false, error: 'Room not found. Check the 4-letter code!' });
    }
    const playerId = String(body.playerId || genCode(8));
    const name = String(body.name || 'Player');
    const existing = room.players.find((p) => p.playerId === playerId);
    if (!existing) {
      const redCount = room.players.filter((p) => p.team === 'red').length;
      const blueCount = room.players.filter((p) => p.team === 'blue').length;
      const preferredTeam =
        body.team === 'red' || body.team === 'blue'
          ? body.team
          : blueCount < redCount
            ? 'blue'
            : 'red';
      room.players.push({
        playerId,
        name,
        team: preferredTeam,
        score: 0,
        roundIndex: 0,
        finished: false,
      });
    } else if (body.team === 'red' || body.team === 'blue') {
      existing.team = body.team;
    }
    return sendJson(res, 200, { ok: true, room });
  }

  if (route === 'room/start' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const code = String(body.roomCode || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) return sendJson(res, 404, { ok: false, error: 'Room not found' });
    room.status = 'playing';
    return sendJson(res, 200, { ok: true, room });
  }

  if (route === 'room/progress' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const code = String(body.roomCode || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) return sendJson(res, 404, { ok: false });
    const player = room.players.find((p) => p.playerId === String(body.playerId));
    if (player) {
      player.score = Number(body.score) || 0;
      player.roundIndex = Number(body.roundIndex) || 0;
      player.finished = Boolean(body.finished);
    }
    if (room.players.every((p) => p.finished)) {
      room.status = 'finished';
    }
    return sendJson(res, 200, { ok: true, room });
  }

  if (route === 'room/state' && req.method === 'GET') {
    const code = (url.searchParams.get('code') || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) return sendJson(res, 404, { ok: false, error: 'Room not found' });
    return sendJson(res, 200, { ok: true, room });
  }

  if (route === 'matchmake' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const playerId = String(body.playerId || '');
    const name = String(body.name || 'Challenger');
    const target = body.target === 'character' ? 'character' : 'anime';
    const mode = body.mode === 'pixel' ? 'pixel' : 'pixelate';
    const levelId = String(body.levelId || 'newbie');
    const roundIds = Array.isArray(body.roundIds) ? body.roundIds.map(Number) : [];

    // Already matched?
    const myEntry = matchQueue.find((q) => q.playerId === playerId);
    if (myEntry?.matchedRoomCode) {
      const room = rooms.get(myEntry.matchedRoomCode);
      if (room) return sendJson(res, 200, { matched: true, room });
    }

    // Look for another waiting human player in same bracket
    const opponent = matchQueue.find(
      (q) =>
        q.playerId !== playerId &&
        !q.matchedRoomCode &&
        q.target === target &&
        q.mode === mode &&
        q.levelId === levelId
    );

    if (opponent) {
      const code = genCode(4);
      const room: RoomState = {
        code,
        kind: '1v1',
        hostId: opponent.playerId,
        target,
        mode,
        levelId,
        seedBase: Math.floor(Math.random() * 10000),
        roundIds,
        status: 'playing',
        players: [
          {
            playerId: opponent.playerId,
            name: opponent.name,
            team: 'red',
            score: 0,
            roundIndex: 0,
            finished: false,
          },
          {
            playerId,
            name,
            team: 'blue',
            score: 0,
            roundIndex: 0,
            finished: false,
          },
        ],
        createdAt: now,
      };
      rooms.set(code, room);
      opponent.matchedRoomCode = code;
      if (myEntry) myEntry.matchedRoomCode = code;
      return sendJson(res, 200, { matched: true, room });
    }

    if (!myEntry) {
      matchQueue.push({ playerId, name, target, mode, levelId, joinedAt: now });
      return sendJson(res, 200, { matched: false, waitingMs: 0 });
    }

    const waited = now - myEntry.joinedAt;
    if (waited >= 3500) {
      // Pair with an Anime Challenger Bot so 1v1 Random Duel is always playable!
      const botNames = ['Satoru_AI', 'Mikasa_99', 'Lelouch_R2', 'Levi_Bot', 'Killua_X'];
      const botName = botNames[Math.floor(Math.random() * botNames.length)];
      const code = genCode(4);
      const room: RoomState = {
        code,
        kind: '1v1',
        hostId: playerId,
        target,
        mode,
        levelId,
        seedBase: Math.floor(Math.random() * 10000),
        roundIds,
        status: 'playing',
        players: [
          {
            playerId,
            name,
            team: 'red',
            score: 0,
            roundIndex: 0,
            finished: false,
          },
          {
            playerId: `bot_${code}`,
            name: botName,
            team: 'blue',
            score: 0,
            roundIndex: 0,
            finished: false,
            isBot: true,
          },
        ],
        createdAt: now,
      };
      rooms.set(code, room);
      const idx = matchQueue.indexOf(myEntry);
      if (idx >= 0) matchQueue.splice(idx, 1);
      return sendJson(res, 200, { matched: true, room, isBotMatch: true });
    }

    return sendJson(res, 200, { matched: false, waitingMs: waited });
  }

  return sendJson(res, 404, { ok: false, error: 'Unknown multiplayer endpoint' });
}
