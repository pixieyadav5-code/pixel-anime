import { FriendEntry, GameMode, GameTarget, InviteItem, LevelId, RoomState } from '../types';

const PROFILE_KEY = 'pixel_anime_profile_v1';
const FRIENDS_KEY = 'pixel_anime_friends_v1';

export interface PlayerProfile {
  playerId: string;
  name: string;
  friendCode: string;
}

function genCode(len: number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function getOrCreateProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlayerProfile;
      if (parsed.playerId && parsed.friendCode) return parsed;
    }
  } catch {
    // ignore
  }
  const profile: PlayerProfile = {
    playerId: `p_${genCode(10)}`,
    name: `Otaku_${genCode(3)}`,
    friendCode: genCode(6),
  };
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
  return profile;
}

export function saveProfileName(name: string): PlayerProfile {
  const current = getOrCreateProfile();
  const updated = { ...current, name: name.trim() || current.name };
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function loadFriends(): FriendEntry[] {
  try {
    const raw = localStorage.getItem(FRIENDS_KEY);
    if (raw) return JSON.parse(raw) as FriendEntry[];
  } catch {
    // ignore
  }
  return [];
}

export function saveFriends(list: FriendEntry[]): void {
  try {
    localStorage.setItem(FRIENDS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export async function sendHeartbeat(profile: PlayerProfile): Promise<InviteItem[]> {
  try {
    const res = await fetch('/api/mp/heartbeat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { invites?: InviteItem[] };
    return data.invites || [];
  } catch {
    return [];
  }
}

export async function lookupFriend(code: string): Promise<FriendEntry> {
  const clean = code.trim().toUpperCase();
  const res = await fetch(`/api/mp/friend-lookup?code=${encodeURIComponent(clean)}`);
  const data = (await res.json()) as { name?: string; online?: boolean };
  return {
    code: clean,
    name: data.name || `Player_${clean}`,
    online: Boolean(data.online),
  };
}

export async function fetchFriendsStatuses(
  codes: string[]
): Promise<Record<string, { online: boolean; name?: string }>> {
  if (codes.length === 0) return {};
  try {
    const res = await fetch('/api/mp/friends-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codes }),
    });
    const data = (await res.json()) as {
      statuses?: Record<string, { online: boolean; name?: string }>;
    };
    return data.statuses || {};
  } catch {
    return {};
  }
}

export async function createRoom(params: {
  kind: '1v1' | 'team';
  profile: PlayerProfile;
  target: GameTarget;
  mode: GameMode;
  levelId: LevelId;
  roundIds: number[];
  autoStart?: boolean;
}): Promise<RoomState> {
  const res = await fetch('/api/mp/room/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind: params.kind,
      playerId: params.profile.playerId,
      name: params.profile.name,
      target: params.target,
      mode: params.mode,
      levelId: params.levelId,
      roundIds: params.roundIds,
      autoStart: params.autoStart,
    }),
  });
  const data = (await res.json()) as { room: RoomState };
  return data.room;
}

export async function joinRoom(params: {
  roomCode: string;
  profile: PlayerProfile;
  team?: 'red' | 'blue';
}): Promise<{ ok: boolean; room?: RoomState; error?: string }> {
  const res = await fetch('/api/mp/room/join', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      roomCode: params.roomCode,
      playerId: params.profile.playerId,
      name: params.profile.name,
      team: params.team,
    }),
  });
  return (await res.json()) as { ok: boolean; room?: RoomState; error?: string };
}

export async function startRoom(roomCode: string): Promise<RoomState | null> {
  const res = await fetch('/api/mp/room/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ roomCode }),
  });
  const data = (await res.json()) as { room?: RoomState };
  return data.room || null;
}

export async function getRoomState(roomCode: string): Promise<RoomState | null> {
  try {
    const res = await fetch(`/api/mp/room/state?code=${encodeURIComponent(roomCode)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { room?: RoomState };
    return data.room || null;
  } catch {
    return null;
  }
}

export async function sendProgress(params: {
  roomCode: string;
  playerId: string;
  score: number;
  roundIndex: number;
  finished: boolean;
}): Promise<RoomState | null> {
  try {
    const res = await fetch('/api/mp/room/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json()) as { room?: RoomState };
    return data.room || null;
  } catch {
    return null;
  }
}

export async function pollMatchmake(params: {
  profile: PlayerProfile;
  target: GameTarget;
  mode: GameMode;
  levelId: LevelId;
  roundIds: number[];
}): Promise<{ matched: boolean; room?: RoomState }> {
  const res = await fetch('/api/mp/matchmake', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerId: params.profile.playerId,
      name: params.profile.name,
      target: params.target,
      mode: params.mode,
      levelId: params.levelId,
      roundIds: params.roundIds,
    }),
  });
  return (await res.json()) as { matched: boolean; room?: RoomState };
}

export async function sendFriendInvite(params: {
  targetCode: string;
  fromProfile: PlayerProfile;
  roomCode: string;
  kind: '1v1' | 'team';
}): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch('/api/mp/invite', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      targetCode: params.targetCode,
      fromId: params.fromProfile.playerId,
      fromName: params.fromProfile.name,
      roomCode: params.roomCode,
      kind: params.kind,
    }),
  });
  return (await res.json()) as { ok: boolean; error?: string };
}

export async function dismissInvite(playerId: string, inviteId: string): Promise<void> {
  await fetch('/api/mp/invite/dismiss', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ playerId, inviteId }),
  });
}
