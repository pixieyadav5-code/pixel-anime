import React, { useState } from 'react';
import { Check, Copy, Swords, Trash2, UserPlus, Users, X } from 'lucide-react';
import { FriendEntry } from '../types';
import { lookupFriend, PlayerProfile } from '../utils/multiplayerApi';

interface FriendsModalProps {
  profile: PlayerProfile;
  friends: FriendEntry[];
  onUpdateName: (name: string) => void;
  onAddFriend: (friend: FriendEntry) => void;
  onRemoveFriend: (code: string) => void;
  onInviteFriend: (friendCode: string, kind: '1v1' | 'team') => void;
  onClose: () => void;
}

export const FriendsModal: React.FC<FriendsModalProps> = ({
  profile,
  friends,
  onUpdateName,
  onAddFriend,
  onRemoveFriend,
  onInviteFriend,
  onClose,
}) => {
  const [nameInput, setNameInput] = useState(profile.name);
  const [codeInput, setCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(profile.friendCode).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1600);
  };

  const handleCopyInviteLink = () => {
    const link = `${window.location.origin}/?addFriend=${encodeURIComponent(profile.friendCode)}`;
    navigator.clipboard?.writeText(link).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1600);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeInput.trim().toUpperCase();
    if (clean.length < 4) {
      setStatusMsg('Enter a valid friend code (e.g. 6 characters).');
      return;
    }
    if (clean === profile.friendCode) {
      setStatusMsg("That's your own friend code!");
      return;
    }
    if (friends.some((f) => f.code === clean)) {
      setStatusMsg('Already in your friends list!');
      return;
    }
    const found = await lookupFriend(clean);
    onAddFriend(found);
    setCodeInput('');
    setStatusMsg(`Added ${found.name} (${found.code})!`);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Users size={22} strokeWidth={2.8} />
            <h2>FRIENDS &amp; PROFILE</h2>
          </div>
          <button type="button" className="btn-pop btn-close-sm" onClick={onClose}>
            <X size={16} strokeWidth={2.8} />
          </button>
        </div>

        <div className="profile-box">
          <div className="profile-row">
            <label className="mini-label" htmlFor="player-name-input">
              YOUR NAME
            </label>
            <div className="inline-edit-row">
              <input
                id="player-name-input"
                className="pop-input"
                value={nameInput}
                maxLength={18}
                onChange={(e) => setNameInput(e.target.value)}
                onBlur={() => onUpdateName(nameInput)}
              />
              <button
                type="button"
                className="btn-pop btn-sm-accent"
                onClick={() => {
                  onUpdateName(nameInput);
                  setStatusMsg('Name saved!');
                }}
              >
                SAVE
              </button>
            </div>
          </div>

          <div className="my-code-row">
            <div>
              <div className="mini-label">YOUR FRIEND CODE</div>
              <div className="big-friend-code">{profile.friendCode}</div>
            </div>
            <div className="code-actions">
              <button type="button" className="btn-pop btn-sm" onClick={handleCopyCode}>
                {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedCode ? 'COPIED!' : 'COPY CODE'}</span>
              </button>
              <button type="button" className="btn-pop btn-sm-cyan" onClick={handleCopyInviteLink}>
                {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedLink ? 'LINK COPIED!' : 'SHARE LINK'}</span>
              </button>
            </div>
          </div>
        </div>

        <form className="add-friend-form" onSubmit={handleAdd}>
          <input
            type="text"
            className="pop-input"
            placeholder="Enter friend's 6-char code (e.g. KIRA42)..."
            value={codeInput}
            maxLength={8}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
          />
          <button type="submit" className="btn-pop btn-sm-accent">
            <UserPlus size={15} strokeWidth={2.8} />
            <span>ADD FRIEND</span>
          </button>
        </form>

        {statusMsg && <div className="modal-status-msg">{statusMsg}</div>}

        <div className="friends-list-wrap">
          <div className="mini-label">YOUR FRIENDS ({friends.length})</div>
          {friends.length === 0 ? (
            <div className="friends-empty">
              No friends added yet. Share your code or paste a friend&apos;s code above!
            </div>
          ) : (
            <ul className="friends-list">
              {friends.map((f) => (
                <li key={f.code} className="friend-item">
                  <div className="friend-info">
                    <span
                      className={`online-dot ${f.online ? 'is-online' : ''}`}
                      title={f.online ? 'Online' : 'Offline'}
                    />
                    <div>
                      <div className="friend-name">{f.name}</div>
                      <div className="friend-code-sub">
                        {f.code} · {f.online ? 'ONLINE' : 'OFFLINE'}
                      </div>
                    </div>
                  </div>
                  <div className="friend-actions">
                    <button
                      type="button"
                      className="btn-pop btn-xs-coral"
                      onClick={() => onInviteFriend(f.code, '1v1')}
                    >
                      <Swords size={13} />
                      <span>1v1</span>
                    </button>
                    <button
                      type="button"
                      className="btn-pop btn-xs-cyan"
                      onClick={() => onInviteFriend(f.code, 'team')}
                    >
                      <Users size={13} />
                      <span>TEAM</span>
                    </button>
                    <button
                      type="button"
                      className="btn-pop btn-xs-plain"
                      onClick={() => onRemoveFriend(f.code)}
                      aria-label={`Remove ${f.name}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
