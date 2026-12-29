import React, { useState } from 'react';
import { Check, Copy, Loader2, Play, Swords, Users, X } from 'lucide-react';
import { FriendEntry, RoomState } from '../types';

interface LobbyModalProps {
  modeKind: 'random1v1' | 'friend1v1' | 'team';
  room: RoomState | null;
  myPlayerId: string;
  friends: FriendEntry[];
  errorMsg: string;
  onJoinByCode: (code: string) => void;
  onSwitchTeam: (team: 'red' | 'blue') => void;
  onInviteFriend: (friendCode: string) => void;
  onStartMatch: () => void;
  onCancel: () => void;
}

export const LobbyModal: React.FC<LobbyModalProps> = ({
  modeKind,
  room,
  myPlayerId,
  friends,
  errorMsg,
  onJoinByCode,
  onSwitchTeam,
  onInviteFriend,
  onStartMatch,
  onCancel,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopyLink = () => {
    if (!room) return;
    const url = `${window.location.origin}/?room=${encodeURIComponent(room.code)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  if (modeKind === 'random1v1' && !room) {
    return (
      <div className="modal-backdrop">
        <div className="modal-card modal-card-sm">
          <div className="matchmaking-box">
            <Loader2 size={40} className="spin-icon" />
            <h2>FINDING 1v1 OPPONENT...</h2>
            <p>Matching you with another anime fan on the same level.</p>
            <button type="button" className="btn-pop btn-sm" onClick={onCancel}>
              CANCEL
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isHost = room?.hostId === myPlayerId;
  const redPlayers = room?.players.filter((p) => p.team === 'red') || [];
  const bluePlayers = room?.players.filter((p) => p.team === 'blue') || [];

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title-row">
            {modeKind === 'team' ? (
              <Users size={22} strokeWidth={2.8} />
            ) : (
              <Swords size={22} strokeWidth={2.8} />
            )}
            <h2>{modeKind === 'team' ? 'TEAM BATTLE LOBBY' : '1v1 FRIEND DUEL'}</h2>
          </div>
          <button type="button" className="btn-pop btn-close-sm" onClick={onCancel}>
            <X size={16} strokeWidth={2.8} />
          </button>
        </div>

        {room && (
          <div className="room-code-banner">
            <div>
              <div className="mini-label">ROOM CODE (SHARE WITH FRIENDS)</div>
              <div className="big-room-code">{room.code}</div>
            </div>
            <button type="button" className="btn-pop btn-sm-cyan" onClick={handleCopyLink}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              <span>{copied ? 'LINK COPIED!' : 'COPY INVITE LINK'}</span>
            </button>
          </div>
        )}

        <form
          className="join-code-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (joinCode.trim().length >= 4) onJoinByCode(joinCode.trim().toUpperCase());
          }}
        >
          <input
            type="text"
            className="pop-input"
            placeholder="Or enter a friend's 4-letter room code..."
            value={joinCode}
            maxLength={6}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
          />
          <button type="submit" className="btn-pop btn-sm">
            JOIN ROOM
          </button>
        </form>

        {errorMsg && <div className="modal-status-msg">{errorMsg}</div>}

        {room && room.kind === 'team' ? (
          <div className="teams-split">
            <div className="team-box team-red">
              <div className="team-box-head">
                <span>TEAM CORAL ({redPlayers.length})</span>
                <button
                  type="button"
                  className="btn-pop btn-xs-plain"
                  onClick={() => onSwitchTeam('red')}
                >
                  JOIN
                </button>
              </div>
              {redPlayers.map((p) => (
                <div key={p.playerId} className="lobby-player-pill">
                  {p.name} {p.playerId === myPlayerId ? '(YOU)' : ''}
                </div>
              ))}
            </div>

            <div className="team-box team-blue">
              <div className="team-box-head">
                <span>TEAM CERULEAN ({bluePlayers.length})</span>
                <button
                  type="button"
                  className="btn-pop btn-xs-plain"
                  onClick={() => onSwitchTeam('blue')}
                >
                  JOIN
                </button>
              </div>
              {bluePlayers.map((p) => (
                <div key={p.playerId} className="lobby-player-pill">
                  {p.name} {p.playerId === myPlayerId ? '(YOU)' : ''}
                </div>
              ))}
            </div>
          </div>
        ) : (
          room && (
            <div className="lobby-players-list">
              <div className="mini-label">PLAYERS IN ROOM ({room.players.length}/2)</div>
              {room.players.map((p) => (
                <div key={p.playerId} className="lobby-player-pill">
                  {p.name} {p.playerId === myPlayerId ? '(YOU)' : ''}
                </div>
              ))}
            </div>
          )
        )}

        {friends.length > 0 && room && (
          <div className="quick-invite-strip">
            <div className="mini-label">1-CLICK INVITE FRIENDS</div>
            <div className="invite-chips">
              {friends.map((f) => (
                <button
                  key={f.code}
                  type="button"
                  className="btn-pop btn-xs-cyan"
                  onClick={() => onInviteFriend(f.code)}
                >
                  <span>+ {f.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="lobby-footer">
          {isHost ? (
            <button type="button" className="btn-pop btn-start-match" onClick={onStartMatch}>
              <Play size={17} fill="currentColor" />
              <span>START MATCH NOW</span>
            </button>
          ) : (
            <div className="waiting-host-note">Waiting for host to start the match...</div>
          )}
        </div>
      </div>
    </div>
  );
};
