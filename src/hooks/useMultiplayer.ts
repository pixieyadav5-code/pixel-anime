import { useEffect, useRef, useState } from 'react';
import { FriendEntry, InviteItem, RoomState } from '../types';
import {
  dismissInvite,
  fetchFriendsStatuses,
  getOrCreateProfile,
  getRoomState,
  joinRoom,
  loadFriends,
  lookupFriend,
  PlayerProfile,
  saveFriends,
  saveProfileName,
  sendHeartbeat,
} from '../utils/multiplayerApi';

export function useMultiplayer(
  screen: 'levels' | 'playing' | 'summary',
  onLaunchRoom: (room: RoomState) => void
) {
  const [profile, setProfile] = useState<PlayerProfile>(() => getOrCreateProfile());
  const [friends, setFriends] = useState<FriendEntry[]>(() => loadFriends());
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [lobbyKind, setLobbyKind] = useState<'random1v1' | 'friend1v1' | 'team' | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [lobbyError, setLobbyError] = useState('');
  const [incomingInvites, setIncomingInvites] = useState<InviteItem[]>([]);
  const matchmakeTimerRef = useRef<number | null>(null);

  // Handle ?addFriend=CODE or ?room=CODE invite links on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const addCode = params.get('addFriend');
    const roomCode = params.get('room');

    if (addCode) {
      const clean = addCode.trim().toUpperCase();
      if (clean && clean !== profile.friendCode) {
        void lookupFriend(clean).then((entry) => {
          setFriends((prev) => {
            if (prev.some((f) => f.code === entry.code)) return prev;
            const next = [...prev, entry];
            saveFriends(next);
            return next;
          });
          setFriendsOpen(true);
        });
      }
      window.history.replaceState({}, '', window.location.pathname);
    }

    if (roomCode) {
      void joinRoom({ roomCode: roomCode.toUpperCase(), profile }).then((res) => {
        if (res.ok && res.room) {
          setRoom(res.room);
          setLobbyKind(res.room.kind === 'team' ? 'team' : 'friend1v1');
        }
      });
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [profile]);

  // Heartbeat for friend online status + incoming invites
  useEffect(() => {
    const tick = async () => {
      const invs = await sendHeartbeat(profile);
      setIncomingInvites(invs);
      if (friends.length > 0) {
        const statuses = await fetchFriendsStatuses(friends.map((f) => f.code));
        setFriends((prev) =>
          prev.map((f) => {
            const st = statuses[f.code.toUpperCase()];
            return st ? { ...f, online: st.online, name: st.name || f.name } : f;
          })
        );
      }
    };
    void tick();
    const id = window.setInterval(() => void tick(), 4000);
    return () => window.clearInterval(id);
  }, [profile, friends.length]);

  // Poll lobby or live room state
  useEffect(() => {
    if (!room) return;
    if (!lobbyKind && screen !== 'playing' && screen !== 'summary') return;

    const id = window.setInterval(async () => {
      const latest = await getRoomState(room.code);
      if (!latest) return;
      setRoom(latest);
      if (lobbyKind && latest.status === 'playing' && screen !== 'playing') {
        onLaunchRoom(latest);
      }
    }, 1200);

    return () => window.clearInterval(id);
  }, [room?.code, lobbyKind, screen, onLaunchRoom]);

  const updateName = (name: string) => {
    setProfile(saveProfileName(name));
  };

  const addFriend = (friend: FriendEntry) => {
    setFriends((prev) => {
      const next = [...prev, friend];
      saveFriends(next);
      return next;
    });
  };

  const removeFriend = (code: string) => {
    setFriends((prev) => {
      const next = prev.filter((f) => f.code !== code);
      saveFriends(next);
      return next;
    });
  };

  const cancelLobby = () => {
    if (matchmakeTimerRef.current) {
      window.clearInterval(matchmakeTimerRef.current);
      matchmakeTimerRef.current = null;
    }
    setLobbyKind(null);
    setRoom(null);
  };

  const acceptInvite = async (inv: InviteItem) => {
    await dismissInvite(profile.playerId, inv.id);
    setIncomingInvites((prev) => prev.filter((i) => i.id !== inv.id));
    const res = await joinRoom({ roomCode: inv.roomCode, profile });
    if (res.ok && res.room) {
      setRoom(res.room);
      if (res.room.status === 'playing') {
        onLaunchRoom(res.room);
      } else {
        setLobbyKind(res.room.kind === 'team' ? 'team' : 'friend1v1');
      }
    }
  };

  const dismissOneInvite = (inviteId: string) => {
    void dismissInvite(profile.playerId, inviteId);
    setIncomingInvites((prev) => prev.filter((i) => i.id !== inviteId));
  };

  return {
    profile,
    friends,
    friendsOpen,
    setFriendsOpen,
    lobbyKind,
    setLobbyKind,
    room,
    setRoom,
    lobbyError,
    setLobbyError,
    incomingInvites,
    matchmakeTimerRef,
    updateName,
    addFriend,
    removeFriend,
    cancelLobby,
    acceptInvite,
    dismissOneInvite,
  };
}
