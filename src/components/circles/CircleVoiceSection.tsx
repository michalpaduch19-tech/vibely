import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Hash,
  Link2,
  Lock,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Plus,
  Settings,
  Trash2,
  Users,
  UserX,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import {
  createCircleVoiceRoom,
  deleteVoiceRoom,
  joinVoiceRoom,
  leaveVoiceRoom,
  sendVoiceSignal,
  updateVoiceParticipantState,
  updateVoiceRoomSettings,
} from '../../services/circles/circle2Repository';
import type {
  CircleChannelRecord,
  CircleMemberRecord,
  CircleVoiceParticipant,
  CircleVoiceRoomRecord,
} from '../../types/circles';
import { AuroraSectionHeader, AuroraUserAvatar } from './CircleAuroraPrimitives';

interface CircleVoiceSectionProps {
  circleId: string;
  currentUid: string;
  currentUserName: string;
  currentUserHandle: string;
  currentUserAvatarUrl?: string;
  isStaff: boolean;
  rooms: CircleVoiceRoomRecord[];
  channels?: CircleChannelRecord[];
  members?: CircleMemberRecord[];
  isPl: boolean;
  onToast: (message: string, tone?: 'ok' | 'err') => void;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

export const CircleVoiceSection: React.FC<CircleVoiceSectionProps> = ({
  circleId,
  currentUid,
  currentUserName,
  currentUserHandle,
  currentUserAvatarUrl,
  isStaff,
  rooms,
  channels = [],
  members = [],
  isPl,
  onToast,
}) => {
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<CircleVoiceRoomRecord | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [maxParticipants, setMaxParticipants] = useState(16);
  const [isPrivate, setIsPrivate] = useState(false);
  const [allowedMemberIds, setAllowedMemberIds] = useState<string[]>([]);
  const [scheduledAt, setScheduledAt] = useState('');
  const [linkedChannelId, setLinkedChannelId] = useState('');
  const [saving, setSaving] = useState(false);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const handledSignalsRef = useRef<Set<string>>(new Set());

  const activeRoom = rooms.find((r) => r.id === activeRoomId) || null;

  const stopAllMedia = () => {
    peersRef.current.forEach((pc) => pc.close());
    peersRef.current.clear();
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setRemoteStreams({});
    handledSignalsRef.current.clear();
  };

  useEffect(() => {
    return () => {
      if (activeRoomId) {
        void leaveVoiceRoom(activeRoomId, currentUid);
      }
      stopAllMedia();
    };
  }, []);

  const getOrCreatePeer = (roomId: string, targetUid: string) => {
    const existing = peersRef.current.get(targetUid);
    if (existing) return existing;
    const pc = new RTCPeerConnection(ICE_SERVERS);
    const local = localStreamRef.current;
    if (local) {
      local.getTracks().forEach((track) => pc.addTrack(track, local));
    }
    pc.ontrack = (event) => {
      const stream = event.streams[0];
      if (stream) {
        setRemoteStreams((prev) => ({ ...prev, [targetUid]: stream }));
      }
    };
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        const key = `ice_${currentUid}_${targetUid}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        void sendVoiceSignal(roomId, key, {
          type: 'candidate',
          candidate: JSON.stringify(event.candidate.toJSON()),
          fromUid: currentUid,
          toUid: targetUid,
        });
      }
    };
    peersRef.current.set(targetUid, pc);
    return pc;
  };

  useEffect(() => {
    if (!activeRoom) return;
    const me = activeRoom.participants[currentUid];
    if (me?.mutedByMod && !muted) {
      setMuted(true);
      localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = false));
      onToast(isPl ? 'Moderator wyciszył Twój mikrofon.' : 'A moderator muted your microphone.', 'err');
    }

    const signals = activeRoom.signals || {};
    Object.entries(signals).forEach(([key, sig]) => {
      if (!sig || sig.toUid !== currentUid || sig.fromUid === currentUid) return;
      if (handledSignalsRef.current.has(key)) return;
      handledSignalsRef.current.add(key);

      void (async () => {
        try {
          const pc = getOrCreatePeer(activeRoom.id, sig.fromUid);
          if (sig.type === 'offer' && sig.sdp) {
            await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: sig.sdp }));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await sendVoiceSignal(activeRoom.id, `ans_${currentUid}_${sig.fromUid}_${Date.now()}`, {
              type: 'answer',
              sdp: answer.sdp,
              fromUid: currentUid,
              toUid: sig.fromUid,
            });
          } else if (sig.type === 'answer' && sig.sdp) {
            if (pc.signalingState === 'have-local-offer') {
              await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: sig.sdp }));
            }
          } else if (sig.type === 'candidate' && sig.candidate) {
            const cand = JSON.parse(sig.candidate) as RTCIceCandidateInit;
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          }
        } catch {
          // Ignore stale/out-of-order signaling packets
        }
      })();
    });

    const currentUids = new Set(Object.keys(activeRoom.participants));
    peersRef.current.forEach((pc, uid) => {
      if (!currentUids.has(uid)) {
        pc.close();
        peersRef.current.delete(uid);
        setRemoteStreams((prev) => {
          const next = { ...prev };
          delete next[uid];
          return next;
        });
      }
    });
  }, [activeRoom, currentUid]);

  const canJoinRoom = (room: CircleVoiceRoomRecord): boolean => {
    if (!room.isPrivate) return true;
    if (isStaff || room.createdBy === currentUid) return true;
    return (room.allowedMemberIds || []).includes(currentUid);
  };

  const handleJoinRoom = async (room: CircleVoiceRoomRecord) => {
    if (!canJoinRoom(room)) {
      onToast(isPl ? 'To prywatny pokój tylko dla zaproszonych.' : 'This room is invite-only.', 'err');
      return;
    }
    const count = Object.keys(room.participants || {}).length;
    if (count >= (room.maxParticipants || 16) && !room.participants[currentUid]) {
      onToast(isPl ? 'Pokój osiągnął limit uczestników.' : 'This room is full.', 'err');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      localStreamRef.current = stream;
      setMuted(false);
      setCameraOn(false);
      setScreenSharing(false);
      setActiveRoomId(room.id);

      const me: CircleVoiceParticipant = {
        uid: currentUid,
        displayName: currentUserName,
        handle: currentUserHandle,
        ...(currentUserAvatarUrl ? { avatarUrl: currentUserAvatarUrl } : {}),
        muted: false,
        cameraOn: false,
        screenSharing: false,
        joinedAt: new Date().toISOString(),
      };
      await joinVoiceRoom(room.id, me);

      const others = Object.keys(room.participants || {}).filter((uid) => uid !== currentUid);
      for (const peerUid of others) {
        const pc = getOrCreatePeer(room.id, peerUid);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await sendVoiceSignal(room.id, `off_${currentUid}_${peerUid}_${Date.now()}`, {
          type: 'offer',
          sdp: offer.sdp,
          fromUid: currentUid,
          toUid: peerUid,
        });
      }
      onToast(isPl ? `Dołączono do pokoju: ${room.title}` : `Joined room: ${room.title}`);
    } catch (err) {
      stopAllMedia();
      setActiveRoomId(null);
      onToast(
        err instanceof Error && err.name === 'NotAllowedError'
          ? isPl ? 'Brak zgody na dostęp do mikrofonu. Sprawdź uprawnienia przeglądarki.' : 'Microphone permission denied.'
          : isPl ? 'Nie udało się dołączyć do pokoju głosowego.' : 'Failed to join voice room.',
        'err'
      );
    }
  };

  const handleLeaveRoom = async () => {
    const id = activeRoomId;
    setActiveRoomId(null);
    stopAllMedia();
    if (id) {
      await leaveVoiceRoom(id, currentUid);
    }
  };

  const toggleMute = async () => {
    if (!activeRoomId) return;
    const next = !muted;
    setMuted(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !next));
    await updateVoiceParticipantState(activeRoomId, currentUid, { muted: next, mutedByMod: false });
  };

  const toggleCamera = async () => {
    if (!activeRoomId || !localStreamRef.current) return;
    try {
      if (!cameraOn) {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
        const vTrack = camStream.getVideoTracks()[0];
        if (vTrack) {
          localStreamRef.current.addTrack(vTrack);
          peersRef.current.forEach((pc) => pc.addTrack(vTrack, localStreamRef.current!));
          if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
          setCameraOn(true);
          await updateVoiceParticipantState(activeRoomId, currentUid, { cameraOn: true });
        }
      } else {
        localStreamRef.current.getVideoTracks().forEach((t) => {
          t.stop();
          localStreamRef.current?.removeTrack(t);
        });
        setCameraOn(false);
        await updateVoiceParticipantState(activeRoomId, currentUid, { cameraOn: false });
      }
    } catch {
      onToast(isPl ? 'Nie udało się uruchomić kamery.' : 'Camera access failed.', 'err');
    }
  };

  const toggleScreenShare = async () => {
    if (!activeRoomId) return;
    try {
      if (!screenSharing) {
        const sStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        screenStreamRef.current = sStream;
        const track = sStream.getVideoTracks()[0];
        if (track) {
          peersRef.current.forEach((pc) => {
            const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
            if (sender) void sender.replaceTrack(track);
            else pc.addTrack(track, sStream);
          });
          track.onended = () => {
            setScreenSharing(false);
            void updateVoiceParticipantState(activeRoomId, currentUid, { screenSharing: false });
          };
          setScreenSharing(true);
          await updateVoiceParticipantState(activeRoomId, currentUid, { screenSharing: true });
        }
      } else {
        screenStreamRef.current?.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
        setScreenSharing(false);
        await updateVoiceParticipantState(activeRoomId, currentUid, { screenSharing: false });
      }
    } catch {
      onToast(isPl ? 'Udostępnianie ekranu zostało anulowane.' : 'Screen share cancelled.', 'err');
    }
  };

  const openCreateModal = () => {
    setEditingRoom(null);
    setTitle('');
    setDescription('');
    setMaxParticipants(16);
    setIsPrivate(false);
    setAllowedMemberIds([]);
    setScheduledAt('');
    setLinkedChannelId('');
    setModalOpen(true);
  };

  const openEditModal = (room: CircleVoiceRoomRecord) => {
    setEditingRoom(room);
    setTitle(room.title);
    setDescription(room.description || '');
    setMaxParticipants(room.maxParticipants || 16);
    setIsPrivate(Boolean(room.isPrivate));
    setAllowedMemberIds(room.allowedMemberIds || []);
    setScheduledAt(room.scheduledAt ? room.scheduledAt.slice(0, 16) : '');
    setLinkedChannelId(room.linkedChannelId || '');
    setModalOpen(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    const clampedMax = Math.max(2, Math.min(32, Number(maxParticipants || 16)));
    const isoScheduled = scheduledAt ? new Date(scheduledAt).toISOString() : '';
    try {
      if (editingRoom) {
        await updateVoiceRoomSettings(editingRoom.id, {
          title: title.trim(),
          description: description.trim(),
          maxParticipants: clampedMax,
          isPrivate,
          allowedMemberIds: isPrivate
            ? Array.from(new Set([editingRoom.createdBy, currentUid, ...allowedMemberIds]))
            : [],
          scheduledAt: isoScheduled || '',
          linkedChannelId: linkedChannelId || '',
        });
        onToast(isPl ? 'Zaktualizowano ustawienia pokoju.' : 'Room settings updated.');
      } else {
        await createCircleVoiceRoom({
          circleId,
          title: title.trim(),
          description: description.trim(),
          createdBy: currentUid,
          createdByName: currentUserName,
          maxParticipants: clampedMax,
          isPrivate,
          allowedMemberIds,
          scheduledAt: isoScheduled || undefined,
          linkedChannelId: linkedChannelId || undefined,
        });
        onToast(isPl ? 'Pokój głosowy utworzony.' : 'Voice room created.');
      }
      setModalOpen(false);
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : isPl ? 'Nie udało się zapisać pokoju.' : 'Save room failed.',
        'err'
      );
    } finally {
      setSaving(false);
    }
  };

  const copyRoomLink = async (roomId: string) => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/circles?circle=${encodeURIComponent(circleId)}&tab=voice&room=${encodeURIComponent(roomId)}`
      );
      onToast(isPl ? 'Skopiowano link do pokoju.' : 'Room link copied.');
    } catch {
      onToast(isPl ? 'Brak dostępu do schowka.' : 'Clipboard denied.', 'err');
    }
  };

  const toggleAllowedMember = (uid: string) => {
    setAllowedMemberIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const channelMap = new Map(channels.map((c) => [c.id, c]));

  return (
    <div className="space-y-5">
      <AuroraSectionHeader
        title={isPl ? 'Pokoje na żywo 2.0' : 'Live rooms 2.0'}
        count={rooms.length}
        subtitle={
          isPl
            ? 'Rozmowy WebRTC z mikrofonem, kamerą, ekranem, kontrolą dostępu i harmonogramem.'
            : 'WebRTC rooms with mic, camera, screen share, access control, and scheduling.'
        }
        action={
          <button
            type="button"
            onClick={openCreateModal}
            className="vc-cta-gradient inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-[13px] font-semibold transition hover:opacity-95 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            {isPl ? 'Nowy pokój' : 'New room'}
          </button>
        }
      />

      {activeRoom && (
        <div className="vc-card border-[var(--vc-violet)]/45 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--vc-success)] animate-pulse" />
                <h3 className="text-[16px] font-semibold text-[var(--vc-text)]">{activeRoom.title}</h3>
                {activeRoom.isPrivate && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--vc-violet)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--vc-violet)] dark:text-[#C4B5FD]">
                    <Lock className="h-3 w-3" />
                    {isPl ? 'Prywatny' : 'Private'}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[12px] text-[var(--vc-text-secondary)] tabular-nums">
                {Object.keys(activeRoom.participants).length}/{activeRoom.maxParticipants || 16}{' '}
                {isPl ? 'uczestników w pokoju' : 'participants connected'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void copyRoomLink(activeRoom.id)}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-[12px] font-medium text-[var(--vc-text)] hover:bg-[var(--vs-surface-hover)] transition cursor-pointer"
            >
              <Link2 className="h-3.5 w-3.5" />
              {isPl ? 'Kopiuj zaproszenie' : 'Copy invite'}
            </button>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {Object.values(activeRoom.participants).map((p) => {
              const isMe = p.uid === currentUid;
              const remoteStream = !isMe ? remoteStreams[p.uid] : null;
              return (
                <div
                  key={p.uid}
                  className={`relative flex flex-col items-center justify-center rounded-2xl border p-4 min-h-[164px] bg-[var(--vc-surface-secondary)] ${
                    !p.muted ? 'border-[var(--vc-violet)]/50' : 'border-[var(--vc-border)]'
                  }`}
                >
                  {isMe && cameraOn ? (
                    <video ref={localVideoRef} autoPlay muted playsInline className="h-28 w-full rounded-xl object-cover" />
                  ) : remoteStream && (p.cameraOn || p.screenSharing) ? (
                    <video
                      autoPlay
                      playsInline
                      ref={(el) => {
                        if (el && el.srcObject !== remoteStream) el.srcObject = remoteStream;
                      }}
                      className="h-28 w-full rounded-xl object-cover"
                    />
                  ) : (
                    <>
                      {remoteStream && (
                        <audio
                          autoPlay
                          ref={(el) => {
                            if (el && el.srcObject !== remoteStream) el.srcObject = remoteStream;
                          }}
                        />
                      )}
                      <AuroraUserAvatar src={p.avatarUrl} name={p.displayName} size="lg" />
                    </>
                  )}
                  <p className="mt-2.5 text-[14px] font-semibold text-[var(--vc-text)]">
                    {p.displayName} {isMe ? (isPl ? '(Ty)' : '(You)') : ''}
                  </p>
                  <p className={`text-[11px] font-medium ${p.muted ? 'text-[var(--vc-text-secondary)]' : 'text-[var(--vc-success)]'}`}>
                    {p.muted ? (isPl ? 'Wyciszony' : 'Muted') : isPl ? 'Mikrofon aktywny' : 'Mic active'}
                    {p.screenSharing ? ` · ${isPl ? 'Ekran' : 'Sharing'}` : ''}
                  </p>

                  {isStaff && !isMe && (
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void updateVoiceParticipantState(activeRoom.id, p.uid, {
                            muted: true,
                            mutedByMod: true,
                          })
                        }
                        className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 py-1 text-[11px] text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                        title={isPl ? 'Wycisz' : 'Mute'}
                      >
                        <MicOff className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void leaveVoiceRoom(activeRoom.id, p.uid)}
                        className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 py-1 text-[11px] text-[var(--vc-danger)] hover:bg-rose-500/10 cursor-pointer"
                        title={isPl ? 'Rozłącz' : 'Kick'}
                      >
                        <UserX className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 border-t border-[var(--vc-border)]">
            <button
              type="button"
              onClick={() => void toggleMute()}
              className={`flex h-10 items-center gap-2 rounded-xl px-4 text-[12px] font-semibold border transition cursor-pointer ${
                muted
                  ? 'bg-rose-500/15 text-[var(--vc-danger)] border-[var(--vc-danger)]/40'
                  : 'bg-[var(--vc-surface-secondary)] text-[var(--vc-text)] border-[var(--vc-border)] hover:bg-[var(--vs-surface-hover)]'
              }`}
            >
              {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {muted ? (isPl ? 'Włącz mikrofon' : 'Unmute') : isPl ? 'Wycisz' : 'Mute'}
            </button>
            <button
              type="button"
              onClick={() => void toggleCamera()}
              className={`flex h-10 items-center gap-2 rounded-xl px-4 text-[12px] font-semibold border transition cursor-pointer ${
                cameraOn
                  ? 'bg-[var(--vc-violet)] text-white border-transparent'
                  : 'bg-[var(--vc-surface-secondary)] text-[var(--vc-text)] border-[var(--vc-border)] hover:bg-[var(--vs-surface-hover)]'
              }`}
            >
              {cameraOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
              {cameraOn ? (isPl ? 'Wyłącz kamerę' : 'Camera off') : isPl ? 'Kamera' : 'Camera'}
            </button>
            <button
              type="button"
              onClick={() => void toggleScreenShare()}
              className={`flex h-10 items-center gap-2 rounded-xl px-4 text-[12px] font-semibold border transition cursor-pointer ${
                screenSharing
                  ? 'bg-[var(--vc-blue)] text-white border-transparent'
                  : 'bg-[var(--vc-surface-secondary)] text-[var(--vc-text)] border-[var(--vc-border)] hover:bg-[var(--vs-surface-hover)]'
              }`}
            >
              <MonitorUp className="h-4 w-4" />
              {screenSharing
                ? isPl ? 'Zatrzymaj ekran' : 'Stop sharing'
                : isPl ? 'Udostępnij ekran' : 'Share screen'}
            </button>
            <button
              type="button"
              onClick={() => void handleLeaveRoom()}
              className="flex h-10 items-center gap-2 rounded-xl bg-[var(--vc-danger)] px-5 text-[12px] font-semibold text-white hover:opacity-90 transition cursor-pointer"
            >
              <PhoneOff className="h-4 w-4" />
              {isPl ? 'Rozłącz' : 'Leave'}
            </button>
          </div>
        </div>
      )}

      {rooms.length === 0 ? (
        <div className="vc-card py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--vs-accent-soft)] text-[var(--vc-violet)]">
            <Volume2 className="h-6 w-6" />
          </div>
          <p className="mt-3 text-[14px] font-medium text-[var(--vc-text)]">
            {isPl ? 'Brak pokoi głosowych' : 'No voice rooms yet'}
          </p>
          <p className="mt-1 text-[12px] text-[var(--vc-text-secondary)]">
            {isPl ? 'Utwórz pierwszy pokój dla swojej społeczności.' : 'Create the first room for your community.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {rooms.map((room) => {
            const count = Object.keys(room.participants || {}).length;
            const joined = activeRoomId === room.id;
            const allowed = canJoinRoom(room);
            const full = count >= (room.maxParticipants || 16) && !joined;
            const linkedCh = room.linkedChannelId ? channelMap.get(room.linkedChannelId) : undefined;
            const scheduledLabel = room.scheduledAt
              ? new Date(room.scheduledAt).toLocaleString(isPl ? 'pl-PL' : 'en-US', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '';
            const canManage = room.createdBy === currentUid || isStaff;

            return (
              <div key={room.id} className="vc-card vc-card-interactive flex flex-col justify-between p-4 gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          count > 0 ? 'bg-[var(--vc-success)]' : 'bg-[var(--vc-border)]'
                        }`}
                      />
                      <Volume2 className="h-4 w-4 shrink-0 text-[var(--vc-violet)]" />
                      <h3 className="text-[15px] font-semibold text-[var(--vc-text)] truncate">{room.title}</h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-medium">
                      {room.isPrivate && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--vc-violet)]/15 px-2 py-0.5 text-[var(--vc-violet)] dark:text-[#C4B5FD]">
                          <Lock className="h-2.5 w-2.5" />
                          {isPl ? 'Na zaproszenie' : 'Invite-only'}
                        </span>
                      )}
                      {scheduledLabel && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#648BFF]/15 px-2 py-0.5 text-[#3B63EB] dark:text-[#93B4FF]">
                          <Calendar className="h-2.5 w-2.5" />
                          {scheduledLabel}
                        </span>
                      )}
                      {linkedCh && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2 py-0.5 text-[var(--vc-text-secondary)]">
                          <Hash className="h-2.5 w-2.5" />
                          {linkedCh.name}
                        </span>
                      )}
                    </div>

                    {room.description && (
                      <p className="text-[13px] text-[var(--vc-text-secondary)]">{room.description}</p>
                    )}

                    <div className="flex items-center gap-2 text-[12px] text-[var(--vc-text-secondary)] tabular-nums">
                      <Users className="h-3.5 w-3.5" />
                      <span>
                        {count}/{room.maxParticipants || 16} {isPl ? 'uczestników' : 'participants'} · {room.createdByName}
                      </span>
                    </div>

                    {count > 0 && (
                      <div className="flex -space-x-2 pt-0.5">
                        {Object.values(room.participants)
                          .slice(0, 6)
                          .map((p) => (
                            <AuroraUserAvatar
                              key={p.uid}
                              src={p.avatarUrl}
                              name={p.displayName}
                              size="xs"
                              className="ring-2 ring-[var(--vc-card)]"
                            />
                          ))}
                      </div>
                    )}
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(room)}
                        className="rounded-lg p-1.5 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
                        title={isPl ? 'Ustawienia pokoju' : 'Room settings'}
                      >
                        <Settings className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteVoiceRoom(room.id)}
                        className="rounded-lg p-1.5 text-[var(--vc-danger)] hover:bg-rose-500/10 cursor-pointer"
                        title={isPl ? 'Usuń pokój' : 'Delete room'}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {joined ? (
                    <button
                      type="button"
                      onClick={() => void handleLeaveRoom()}
                      className="h-10 flex-1 rounded-xl border border-[var(--vc-danger)]/40 text-[12px] font-semibold text-[var(--vc-danger)] hover:bg-rose-500/10 transition cursor-pointer"
                    >
                      {isPl ? 'Opuść pokój' : 'Leave room'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!allowed || full}
                      onClick={() => void handleJoinRoom(room)}
                      className="h-10 flex-1 rounded-xl bg-[var(--vc-violet)] text-[12px] font-semibold text-white hover:bg-[var(--vs-accent-hover)] transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {!allowed
                        ? isPl ? 'Tylko dla zaproszonych' : 'Invite only'
                        : full
                          ? isPl ? 'Pokój pełny' : 'Room full'
                          : isPl ? 'Dołącz do rozmowy' : 'Join room'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void copyRoomLink(room.id)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] transition cursor-pointer"
                    title={isPl ? 'Kopiuj link' : 'Copy link'}
                  >
                    <Link2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveRoom}
            className="vc-card w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4 bg-[var(--vc-elevated)]"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[var(--vc-text)]">
                {editingRoom
                  ? isPl ? 'Ustawienia pokoju na żywo' : 'Live room settings'
                  : isPl ? 'Nowy pokój głosowy' : 'New voice room'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isPl ? 'Nazwa pokoju (np. Spotkanie zespołu)' : 'Room name'}
              className="h-11 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3.5 text-[14px] text-[var(--vc-text)] placeholder:text-[var(--vc-text-secondary)]"
            />
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder={isPl ? 'Opis (opcjonalnie)' : 'Description (optional)'}
              className="w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] p-3 text-[13px] text-[var(--vc-text)] placeholder:text-[var(--vc-text-secondary)]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[12px] font-medium text-[var(--vc-text-secondary)]">
                  {isPl ? 'Maks. uczestników (2–32)' : 'Max participants (2–32)'}
                </span>
                <input
                  type="number"
                  min={2}
                  max={32}
                  value={maxParticipants}
                  onChange={(e) => setMaxParticipants(Number(e.target.value))}
                  className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-[13px] text-[var(--vc-text)]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[12px] font-medium text-[var(--vc-text-secondary)]">
                  {isPl ? 'Zaplanowana data (opcj.)' : 'Schedule (optional)'}
                </span>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-[12px] text-[var(--vc-text)]"
                />
              </label>
            </div>

            {channels.length > 0 && (
              <label className="block space-y-1">
                <span className="text-[12px] font-medium text-[var(--vc-text-secondary)]">
                  {isPl ? 'Powiązany kanał tekstowy' : 'Linked text channel'}
                </span>
                <select
                  value={linkedChannelId}
                  onChange={(e) => setLinkedChannelId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-[13px] text-[var(--vc-text)]"
                >
                  <option value="">{isPl ? 'Brak powiązania' : 'None'}</option>
                  {channels.filter((c) => !c.archived).map((c) => (
                    <option key={c.id} value={c.id}>
                      #{c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="flex items-center gap-2.5 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/60 px-3 py-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="accent-[#8B5CF6]"
              />
              <Lock className="h-4 w-4 text-[var(--vc-violet)]" />
              <div className="min-w-0">
                <p className="text-[12px] font-semibold text-[var(--vc-text)]">
                  {isPl ? 'Pokój prywatny (na zaproszenie)' : 'Private invite-only room'}
                </p>
                <p className="text-[11px] text-[var(--vc-text-secondary)]">
                  {isPl ? 'Tylko wybrane osoby oraz administracja mogą dołączyć.' : 'Only invited members and staff can join.'}
                </p>
              </div>
            </label>

            {isPrivate && members.length > 0 && (
              <div className="max-h-40 overflow-y-auto rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/40 p-2 space-y-1">
                {members
                  .filter((m) => m.uid !== currentUid)
                  .map((m) => {
                    const checked = allowedMemberIds.includes(m.uid);
                    return (
                      <label
                        key={m.uid}
                        className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAllowedMember(m.uid)}
                          className="accent-[#8B5CF6]"
                        />
                        <AuroraUserAvatar src={m.avatarUrl} name={m.displayName} size="xs" />
                        <span className="truncate text-[12px] font-medium text-[var(--vc-text)]">
                          {m.displayName}
                        </span>
                        <span className="text-[11px] text-[var(--vc-text-secondary)]">@{m.handle}</span>
                      </label>
                    );
                  })}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-10 rounded-xl border border-[var(--vc-border)] px-4 text-[12px] font-medium text-[var(--vc-text-secondary)] cursor-pointer"
              >
                {isPl ? 'Anuluj' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="vc-cta-gradient h-10 rounded-xl px-5 text-[12px] font-semibold disabled:opacity-50 cursor-pointer"
              >
                {saving
                  ? isPl ? 'Zapisywanie...' : 'Saving...'
                  : editingRoom
                    ? isPl ? 'Zapisz zmiany' : 'Save changes'
                    : isPl ? 'Utwórz pokój' : 'Create room'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
