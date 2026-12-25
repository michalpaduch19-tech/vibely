import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Globe,
  ImagePlus,
  Loader2,
  Lock,
  MinusCircle,
  Plus,
  RefreshCw,
  Sparkles,
  UserCheck,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  checkUsernameAvailability,
  isValidHandleFormat,
  normalizeHandle,
} from '../../services/repositories/firebaseRepository';
import {
  AccentColorId,
  AvatarPresetId,
  CollectionCoverVariant,
  FollowRequestItem,
  UserCollection,
  UserProfile,
  VibeItem,
} from '../../types/vibe';

const PROFILE_ACCENT_OPTIONS: Array<{
  id: AccentColorId;
  swatch: string;
}> = [
  { id: 'violet', swatch: 'bg-[#6D4AFF]' },
  { id: 'blue', swatch: 'bg-[#38BDF8]' },
  { id: 'mint', swatch: 'bg-[#34D399]' },
  { id: 'lavender', swatch: 'bg-[#B8A9FF]' },
];
import { Avatar } from '../ui/Avatar';
import { AvatarPicker } from '../ui/AvatarPicker';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/FeedbackStates';
import {
  Input,
  SegmentedControl,
  Select,
  Switch,
  Textarea,
} from '../ui/FormControls';
import { Modal } from '../ui/Modal';
import { ReportModal } from '../vibe/ReportModal';
import { VibeCard } from '../vibe/VibeCard';
import {
  COLLECTION_COVER_STYLES,
  COLLECTION_COVER_VARIANTS,
  CollectionCover,
} from './CollectionCover';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  emailVerified: boolean;
}

type HandleCheckStatus =
  | 'idle'
  | 'current'
  | 'checking'
  | 'available'
  | 'taken'
  | 'invalid';

export function EditProfileModal({
  isOpen,
  onClose,
  profile,
  emailVerified,
}: EditProfileModalProps) {
  const { t, format } = useLanguage();
  const { updateProfile } = useWorkspace();

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [handle, setHandle] = useState(profile.handle);
  const [statusText, setStatusText] = useState(profile.statusText ?? '');
  const [location, setLocation] = useState(profile.location);
  const [bio, setBio] = useState(profile.bio);
  const [profileAccent, setProfileAccent] = useState<AccentColorId>(
    profile.profileAccent ?? 'violet'
  );
  const [isPrivate, setIsPrivate] = useState(Boolean(profile.isPrivate));
  const [avatarPreset, setAvatarPreset] = useState<AvatarPresetId>(
    profile.avatarPreset ?? 'orbital-violet'
  );
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [removeAvatarUrl, setRemoveAvatarUrl] = useState(false);
  const [handleStatus, setHandleStatus] = useState<HandleCheckStatus>('current');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setDisplayName(profile.displayName);
    setHandle(profile.handle);
    setStatusText(profile.statusText ?? '');
    setLocation(profile.location);
    setBio(profile.bio);
    setProfileAccent(profile.profileAccent ?? 'violet');
    setIsPrivate(Boolean(profile.isPrivate));
    setAvatarPreset(profile.avatarPreset ?? 'orbital-violet');
    setAvatarFile(null);
    setRemoveAvatarUrl(false);
    setHandleStatus('current');
    setFormError(null);
  }, [isOpen, profile]);

  useEffect(() => {
    if (!isOpen) return;
    const normalized = normalizeHandle(handle);
    const currentNormalized = normalizeHandle(profile.handle);

    if (normalized === currentNormalized) {
      setHandleStatus('current');
      return;
    }
    if (!isValidHandleFormat(normalized)) {
      setHandleStatus('invalid');
      return;
    }

    let cancelled = false;
    setHandleStatus('checking');
    const timer = window.setTimeout(async () => {
      try {
        const res = await checkUsernameAvailability(normalized);
        if (!cancelled) {
          if (!res.valid) setHandleStatus('invalid');
          else setHandleStatus(res.available ? 'available' : 'taken');
        }
      } catch {
        if (!cancelled) setHandleStatus('idle');
      }
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [handle, isOpen, profile.handle]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (displayName.trim().length < 2) {
      setFormError(t.profile.validationDisplayName);
      return;
    }
    const normalized = normalizeHandle(handle);
    if (!isValidHandleFormat(normalized)) {
      setFormError(t.profile.validationHandle);
      return;
    }
    if (handleStatus === 'taken') {
      setFormError(t.profile.validationHandleTaken);
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      await updateProfile({
        displayName,
        handle: normalized,
        statusText,
        location,
        bio,
        preferredMood: profile.preferredMood,
        profileAccent,
        isPrivate,
        avatarPreset,
        avatarFile: avatarFile ?? undefined,
        removeAvatarUrl,
      });
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t.profile.saveError);
    } finally {
      setIsSaving(false);
    }
  };

  const normalizedPreview = normalizeHandle(handle);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t.profile.editModalTitle}
      description={t.profile.editModalDesc}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button
            type="submit"
            form="vs-edit-profile-form"
            isLoading={isSaving}
            disabled={handleStatus === 'checking' || handleStatus === 'taken' || handleStatus === 'invalid'}
          >
            {t.common.saveChanges}
          </Button>
        </>
      }
    >
      <form id="vs-edit-profile-form" onSubmit={handleSubmit} className="space-y-4">
        <AvatarPicker
          displayName={displayName}
          selectedPreset={avatarPreset}
          onSelectPreset={setAvatarPreset}
          currentAvatarUrl={removeAvatarUrl ? undefined : profile.avatarUrl}
          selectedFile={avatarFile}
          onSelectFile={(file) => {
            setAvatarFile(file);
            if (file) setRemoveAvatarUrl(false);
          }}
          onClearUploadedUrl={() => setRemoveAvatarUrl(true)}
          allowUpload={emailVerified}
          uploadDisabledHint={t.profile.avatarUploadHint}
          label={t.profile.avatarLabel}
          uploadLabel={t.profile.avatarUploadLabel}
        />

        <Input
          id="edit-display-name"
          label={t.profile.displayNameLabel}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={60}
        />

        <div className="space-y-1.5">
          <Input
            id="edit-handle"
            label={t.profile.handleLabel}
            value={handle}
            onChange={(e) =>
              setHandle(e.target.value.replace(/^@+/, '').toLowerCase())
            }
            maxLength={28}
          />
          <div className="flex items-center gap-1.5 text-xs">
            {handleStatus === 'checking' && (
              <span className="inline-flex items-center gap-1.5 text-[#687696] dark:text-[#8E9EBE]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {t.profile.handleChecking}
              </span>
            )}
            {handleStatus === 'available' && (
              <span className="inline-flex items-center gap-1.5 text-[#0F766E] dark:text-[#6EE7B7]">
                <Check className="w-3.5 h-3.5" />
                {format(t.profile.handleAvailable, { handle: normalizedPreview })}
              </span>
            )}
            {handleStatus === 'current' && (
              <span className="text-[#687696] dark:text-[#8E9EBE]">
                {t.profile.handleCurrent}
              </span>
            )}
            {handleStatus === 'taken' && (
              <span className="text-rose-600 dark:text-rose-400">
                {t.profile.handleTaken}
              </span>
            )}
            {handleStatus === 'invalid' && (
              <span className="text-rose-600 dark:text-rose-400">
                {t.profile.handleInvalid}
              </span>
            )}
          </div>
        </div>

        <Input
          id="edit-status-text"
          label={t.profile.statusTextLabel}
          placeholder={t.profile.statusTextPlaceholder}
          value={statusText}
          onChange={(e) => setStatusText(e.target.value)}
          maxLength={160}
        />

        <Input
          id="edit-location"
          label={t.profile.locationLabel}
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          maxLength={80}
        />

        <Textarea
          id="edit-bio"
          label={t.profile.bioLabel}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={600}
          rightMeta={`${bio.length}/600`}
        />

        <div className="space-y-2 pt-1">
          <div>
            <span className="block text-sm font-medium text-[#0C1224] dark:text-[#F1F5FB]">
              {t.profile.accentLabel}
            </span>
            <p className="text-xs text-[#687696] dark:text-[#8E9EBE]">
              {t.profile.accentHint}
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PROFILE_ACCENT_OPTIONS.map((option) => {
              const selected = profileAccent === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setProfileAccent(option.id)}
                  aria-pressed={selected}
                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#6D4AFF] bg-[#6D4AFF]/10 text-[#0C1224] dark:text-[#F1F5FB]'
                      : 'border-[#DCE3F0] dark:border-[rgba(184,169,255,0.16)] bg-[#F6F8FC] dark:bg-[#0B101E] text-[#465473] dark:text-[#9FB0CF] hover:border-[#6D4AFF]/50'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full shrink-0 ${option.swatch}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{t.settings.accents[option.id]}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-1">
          <Switch
            id="edit-private-account"
            checked={isPrivate}
            onChange={setIsPrivate}
            label={t.profile.privateProfileToggleLabel}
          />
        </div>

        {formError && (
          <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
            {formError}
          </p>
        )}
      </form>
    </Modal>
  );
}

interface FollowRequestsModalProps {
  isOpen: boolean;
  onClose: () => void;
  requests: FollowRequestItem[];
}

export function FollowRequestsModal({
  isOpen,
  onClose,
  requests,
}: FollowRequestsModalProps) {
  const { navigateToPath } = useRouter();
  const { t } = useLanguage();
  const { respondFollowRequest } = useWorkspace();
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleAction = async (
    req: FollowRequestItem,
    action: 'accept' | 'decline'
  ) => {
    setBusyId(req.requesterId);
    try {
      await respondFollowRequest(
        req.requesterId,
        req.requesterProfile?.handle || 'user',
        action
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t.profile.followRequestsModalTitle}
      description={t.profile.followRequestsModalDesc}
      footer={
        <Button variant="secondary" onClick={onClose}>
          {t.common.close}
        </Button>
      }
    >
      {requests.length === 0 ? (
        <p className="text-sm text-[#687696] dark:text-[#8E9EBE] py-4 text-center">
          {t.profile.followRequestsEmpty}
        </p>
      ) : (
        <div className="divide-y divide-[#DCE3F0] dark:divide-[rgba(184,169,255,0.12)]">
          {requests.map((req) => {
            const p = req.requesterProfile;
            const isBusy = busyId === req.requesterId;
            return (
              <div
                key={req.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigateToPath(
                      `/profile?uid=${encodeURIComponent(req.requesterId)}`
                    );
                  }}
                  className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                >
                  <Avatar
                    name={p?.displayName || t.profile.defaultCreatorName}
                    src={p?.avatarUrl}
                    preset={p?.avatarPreset}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB] truncate">
                      {p?.displayName || t.profile.defaultCreatorName}
                    </p>
                    <p className="text-xs text-[#687696] dark:text-[#7081A3] truncate">
                      @{p?.handle || req.requesterId.slice(0, 8)}
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="primary"
                    isLoading={isBusy}
                    leftIcon={<Check className="w-3.5 h-3.5" />}
                    onClick={() => void handleAction(req, 'accept')}
                  >
                    {t.profile.acceptRequestBtn}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={isBusy}
                    leftIcon={<X className="w-3.5 h-3.5" />}
                    onClick={() => void handleAction(req, 'decline')}
                  >
                    {t.profile.declineRequestBtn}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

interface ConnectionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab: 'followers' | 'following';
  targetProfile?: UserProfile;
  isOwnProfile?: boolean;
}

export function ConnectionsModal({
  isOpen,
  onClose,
  initialTab,
  targetProfile,
  isOwnProfile = true,
}: ConnectionsModalProps) {
  const { navigateToPath } = useRouter();
  const { t, format } = useLanguage();
  const {
    firebaseUser,
    followingIds,
    pendingFollowIds,
    fetchOwnerConnections,
    fetchProfileConnections,
    removeFollower,
    toggleFollow,
  } = useWorkspace();

  const [tab, setTab] = useState<'followers' | 'following'>(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [restricted, setRestricted] = useState(false);
  const [followers, setFollowers] = useState<UserProfile[]>([]);
  const [following, setFollowing] = useState<UserProfile[]>([]);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadConnections = useCallback(async () => {
    if (!isOpen) return;
    setLoading(true);
    setError(null);
    setRestricted(false);
    try {
      if (targetProfile && !isOwnProfile) {
        const res = await fetchProfileConnections(targetProfile);
        setFollowers(res.followers);
        setFollowing(res.following);
        setRestricted(res.restricted);
      } else {
        const res = await fetchOwnerConnections();
        setFollowers(res.followers);
        setFollowing(res.following);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.profile.connectionsLoadError);
    } finally {
      setLoading(false);
    }
  }, [
    fetchOwnerConnections,
    fetchProfileConnections,
    isOpen,
    isOwnProfile,
    t.profile.connectionsLoadError,
    targetProfile,
  ]);

  useEffect(() => {
    void loadConnections();
  }, [loadConnections]);

  const list = tab === 'followers' ? followers : following;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        tab === 'followers'
          ? format(t.profile.connectionsFollowersTab, { count: followers.length })
          : format(t.profile.connectionsFollowingTab, { count: following.length })
      }
      footer={
        <Button variant="secondary" onClick={onClose}>
          {t.common.close}
        </Button>
      }
    >
      <div className="space-y-4">
        <SegmentedControl<'followers' | 'following'>
          ariaLabel={t.profile.tabsAria}
          value={tab}
          onChange={setTab}
          options={[
            {
              value: 'followers',
              label: format(t.profile.connectionsFollowersTab, {
                count: followers.length,
              }),
            },
            {
              value: 'following',
              label: format(t.profile.connectionsFollowingTab, {
                count: following.length,
              }),
            },
          ]}
        />

        {loading ? (
          <div className="space-y-3 py-2">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="flex items-center justify-between gap-3 py-1">
                <div className="flex items-center gap-3 min-w-0">
                  <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <Skeleton className="h-8 w-20 rounded-xl" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="py-6 text-center space-y-3">
            <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
              {error}
            </p>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() => void loadConnections()}
            >
              {t.profile.connectionsRetryBtn}
            </Button>
          </div>
        ) : restricted ? (
          <div className="py-6 text-center space-y-2">
            <Lock className="w-5 h-5 mx-auto text-[#5B37EB] dark:text-[#B8A9FF]" />
            <p className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
              {t.profile.connectionsPrivateTitle}
            </p>
            <p className="text-xs text-[#687696] dark:text-[#8E9EBE] max-w-xs mx-auto">
              {t.profile.connectionsPrivateDesc}
            </p>
          </div>
        ) : list.length === 0 ? (
          <p className="text-sm text-[#687696] dark:text-[#8E9EBE] py-4 text-center">
            {tab === 'followers'
              ? t.profile.connectionsEmptyFollowers
              : t.profile.connectionsEmptyFollowing}
          </p>
        ) : (
          <div className="divide-y divide-[#DCE3F0] dark:divide-[rgba(184,169,255,0.12)] max-h-80 overflow-y-auto">
            {list.map((person) => {
              const isMe = Boolean(firebaseUser?.uid && person.uid === firebaseUser.uid);
              const isPersonFollowing = followingIds.has(person.uid);
              const isPersonRequested = pendingFollowIds.has(person.uid);

              return (
                <div
                  key={person.uid}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigateToPath(
                        isMe
                          ? '/profile'
                          : `/profile?uid=${encodeURIComponent(person.uid)}`
                      );
                    }}
                    className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                  >
                    <Avatar
                      name={person.displayName}
                      src={person.avatarUrl}
                      preset={person.avatarPreset}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB] truncate">
                        {person.displayName}
                      </p>
                      <p className="text-xs text-[#687696] dark:text-[#7081A3] truncate">
                        @{person.handle}
                      </p>
                    </div>
                  </button>

                  {isOwnProfile && tab === 'followers' ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      isLoading={busyUid === person.uid}
                      leftIcon={<UserMinus className="w-3.5 h-3.5" />}
                      onClick={async () => {
                        setBusyUid(person.uid);
                        try {
                          await removeFollower(person.uid, person.handle);
                          setFollowers((prev) =>
                            prev.filter((f) => f.uid !== person.uid)
                          );
                        } finally {
                          setBusyUid(null);
                        }
                      }}
                    >
                      {t.profile.removeFollowerBtn}
                    </Button>
                  ) : !isMe ? (
                    <Button
                      size="sm"
                      variant={
                        isPersonFollowing
                          ? 'secondary'
                          : isPersonRequested
                            ? 'ghost'
                            : 'primary'
                      }
                      isLoading={busyUid === person.uid}
                      leftIcon={
                        isPersonFollowing ? (
                          <UserCheck className="w-3.5 h-3.5" />
                        ) : !isPersonRequested ? (
                          <UserPlus className="w-3.5 h-3.5" />
                        ) : undefined
                      }
                      onClick={async () => {
                        setBusyUid(person.uid);
                        try {
                          await toggleFollow(person.uid, person.handle);
                          if (isOwnProfile && tab === 'following' && isPersonFollowing) {
                            setFollowing((prev) =>
                              prev.filter((f) => f.uid !== person.uid)
                            );
                          }
                        } finally {
                          setBusyUid(null);
                        }
                      }}
                    >
                      {isPersonFollowing
                        ? t.profile.followingBtn
                        : isPersonRequested
                          ? t.profile.requestedBtn
                          : person.isPrivate
                            ? t.profile.requestFollowBtn
                            : t.profile.followBtn}
                    </Button>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}

interface CollectionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingCollection: UserCollection | null;
}

export function CollectionFormModal({
  isOpen,
  onClose,
  editingCollection,
}: CollectionFormModalProps) {
  const { t } = useLanguage();
  const { createCollection, editCollection } = useWorkspace();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'private' | 'space'>('private');
  const [coverVariant, setCoverVariant] =
    useState<CollectionCoverVariant>('aurora-violet');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | undefined>(undefined);
  const [removeCoverUrl, setRemoveCoverUrl] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setName(editingCollection?.name ?? '');
    setDescription(editingCollection?.description ?? '');
    setVisibility(editingCollection?.visibility ?? 'private');
    setCoverVariant(editingCollection?.coverVariant ?? 'aurora-violet');
    setCoverFile(null);
    setCoverPreviewUrl(editingCollection?.coverUrl);
    setRemoveCoverUrl(false);
    setError(null);
  }, [editingCollection, isOpen]);

  useEffect(() => {
    return () => {
      if (coverPreviewUrl && coverPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(coverPreviewUrl);
      }
    };
  }, [coverPreviewUrl]);

  const handleCoverFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (coverPreviewUrl && coverPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(coverPreviewUrl);
    }
    setCoverFile(file);
    setCoverPreviewUrl(URL.createObjectURL(file));
    setRemoveCoverUrl(false);
  };

  const handleRemoveCoverPhoto = () => {
    if (coverPreviewUrl && coverPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(coverPreviewUrl);
    }
    setCoverFile(null);
    setCoverPreviewUrl(undefined);
    if (editingCollection?.coverUrl) {
      setRemoveCoverUrl(true);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(t.profile.collectionValidationName);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editingCollection) {
        await editCollection(editingCollection.id, {
          name,
          description,
          visibility,
          coverVariant,
          coverFile,
          removeCoverUrl,
        });
      } else {
        await createCollection({
          name,
          description,
          visibility,
          coverVariant,
          coverFile,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.collectionError);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        editingCollection
          ? t.profile.collectionModalEditTitle
          : t.profile.collectionModalCreateTitle
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button type="submit" form="vs-collection-form" isLoading={saving}>
            {editingCollection ? t.common.saveChanges : t.common.create}
          </Button>
        </>
      }
    >
      <form id="vs-collection-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Live Cover Preview */}
        <div className="space-y-2">
          <span className="block text-sm font-medium text-[#0C1224] dark:text-[#F1F5FB]">
            {t.profile.collectionCoverLabel}
          </span>
          <CollectionCover
            coverVariant={coverVariant}
            coverUrl={coverPreviewUrl}
            alt={name || t.profile.collectionModalCreateTitle}
            className="h-28 rounded-2xl border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.16)]"
          >
            <div className="h-full p-3.5 flex flex-col justify-end">
              <p className="font-display text-sm font-bold text-white truncate">
                {name.trim() || t.profile.collectionNamePlaceholder}
              </p>
            </div>
          </CollectionCover>

          {/* Preset Cover Swatches */}
          <div className="grid grid-cols-5 gap-2 pt-1">
            {COLLECTION_COVER_VARIANTS.map((variant) => {
              const selected = coverVariant === variant;
              return (
                <button
                  key={variant}
                  type="button"
                  title={t.profile.collectionCoverPresets[variant]}
                  aria-label={t.profile.collectionCoverPresets[variant]}
                  onClick={() => setCoverVariant(variant)}
                  className={`h-9 rounded-xl ${COLLECTION_COVER_STYLES[variant]} transition-all cursor-pointer flex items-center justify-center ${
                    selected
                      ? 'ring-2 ring-offset-2 ring-[#5B37EB] dark:ring-[#B8A9FF] dark:ring-offset-[#0C1224]'
                      : 'opacity-85 hover:opacity-100'
                  }`}
                >
                  {selected && <Check className="w-4 h-4 text-white drop-shadow" />}
                </button>
              );
            })}
          </div>

          {/* Optional Custom Cover Upload */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <label className="inline-flex items-center gap-2 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#EEF2FA] dark:bg-[#151D33] border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.16)] text-xs font-medium text-[#0C1224] dark:text-[#F1F5FB] hover:bg-[#E2E9F6] dark:hover:bg-[#1C2744] transition-colors cursor-pointer">
              <ImagePlus className="w-3.5 h-3.5 text-[#5B37EB] dark:text-[#B8A9FF]" />
              <span>{coverFile ? coverFile.name : t.profile.collectionCoverPhotoLabel}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleCoverFileChange}
                className="sr-only"
              />
            </label>
            {coverPreviewUrl && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                leftIcon={<X className="w-3.5 h-3.5" />}
                onClick={handleRemoveCoverPhoto}
              >
                {t.profile.collectionCoverRemove}
              </Button>
            )}
          </div>
          <p className="text-[11px] text-[#687696] dark:text-[#8E9EBE]">
            {t.profile.collectionCoverPhotoHint}
          </p>
        </div>

        <Input
          id="collection-name-input"
          label={t.profile.collectionNameLabel}
          placeholder={t.profile.collectionNamePlaceholder}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          maxLength={100}
        />
        <Textarea
          id="collection-desc-input"
          label={t.profile.collectionDescLabel}
          placeholder={t.profile.collectionDescPlaceholder}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={600}
          rightMeta={`${description.length}/600`}
        />
        <Select
          id="collection-visibility-select"
          label={t.profile.collectionVisibilityLabel}
          value={visibility}
          onChange={(e) =>
            setVisibility(e.target.value as 'private' | 'space')
          }
          options={[
            { value: 'private', label: t.profile.collectionPrivateOption },
            { value: 'space', label: t.profile.collectionSpaceOption },
          ]}
        />
        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

interface CollectionDetailModalProps {
  collection: UserCollection | null;
  onClose: () => void;
  onEditCollection?: (col: UserCollection) => void;
  onOpenClips: () => void;
}

export function CollectionDetailModal({
  collection,
  onClose,
  onEditCollection,
  onOpenClips,
}: CollectionDetailModalProps) {
  const { navigateToPath } = useRouter();
  const { t, format } = useLanguage();
  const {
    firebaseUser,
    items,
    savedIds,
    savedCollectionMap,
    hiddenAuthorIds,
    youthSafeMode,
    fetchCollectionPosts,
    fetchSavedPostsList,
    assignPostCollection,
    toggleBookmark,
    deleteVibe,
  } = useWorkspace();

  const [posts, setPosts] = useState<VibeItem[]>([]);
  const [savedPosts, setSavedPosts] = useState<VibeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyPostId, setBusyPostId] = useState<string | null>(null);

  const isOwner = Boolean(
    collection && firebaseUser?.uid && collection.ownerId === firebaseUser.uid
  );

  useEffect(() => {
    if (!collection) {
      setPosts([]);
      setSavedPosts([]);
      return;
    }
    let active = true;
    setLoading(true);
    void Promise.all([
      fetchCollectionPosts(collection),
      isOwner ? fetchSavedPostsList() : Promise.resolve([] as VibeItem[]),
    ])
      .then(([colPosts, ownerSaved]) => {
        if (!active) return;
        setPosts(colPosts);
        setSavedPosts(ownerSaved);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [collection, fetchCollectionPosts, fetchSavedPostsList, isOwner]);

  const visiblePosts = useMemo(() => {
    if (!collection) return [];
    const itemsById = new Map(items.map((it) => [it.id, it]));
    return posts
      .filter((post) => {
        if (isOwner) {
          const mappedCol = savedCollectionMap[post.id];
          if (mappedCol !== undefined && mappedCol !== collection.id) {
            return false;
          }
        }
        const isOwnPost = Boolean(
          firebaseUser?.uid && post.authorId === firebaseUser.uid
        );
        if (!isOwnPost && hiddenAuthorIds.has(post.authorId)) return false;
        const updated = itemsById.get(post.id);
        const modStatus = updated?.moderationStatus ?? post.moderationStatus;
        if (!isOwnPost && modStatus === 'hidden') return false;
        if (!isOwnPost && modStatus === 'limited' && youthSafeMode) return false;
        return true;
      })
      .map((post) => {
        const updated = itemsById.get(post.id);
        return {
          ...post,
          bookmarked: savedIds.has(post.id),
          ...(updated
            ? {
                title: updated.title,
                content: updated.content,
                mood: updated.mood,
                hashtags: updated.hashtags,
                likedByMe: updated.likedByMe,
                likesCount: updated.likesCount,
                commentsCount: updated.commentsCount,
                moderationStatus: updated.moderationStatus,
              }
            : {}),
        };
      });
  }, [
    collection,
    firebaseUser?.uid,
    hiddenAuthorIds,
    isOwner,
    items,
    posts,
    savedCollectionMap,
    savedIds,
    youthSafeMode,
  ]);

  const addableSavedPosts = useMemo(() => {
    if (!isOwner || !collection) return [];
    const presentIds = new Set(visiblePosts.map((p) => p.id));
    return savedPosts.filter(
      (p) =>
        !presentIds.has(p.id) &&
        (savedCollectionMap[p.id] ?? null) !== collection.id
    );
  }, [collection, isOwner, savedCollectionMap, savedPosts, visiblePosts]);

  const handleAssignToThis = async (post: VibeItem) => {
    if (!collection) return;
    setBusyPostId(post.id);
    try {
      await assignPostCollection(post.id, collection.id);
      setPosts((prev) =>
        prev.some((p) => p.id === post.id) ? prev : [post, ...prev]
      );
    } finally {
      setBusyPostId(null);
    }
  };

  const handleRemoveFromThis = async (postId: string) => {
    setBusyPostId(postId);
    try {
      await assignPostCollection(postId, null);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } finally {
      setBusyPostId(null);
    }
  };

  return (
    <Modal
      isOpen={Boolean(collection)}
      onClose={onClose}
      title={collection?.name || t.profile.collectionBrowseTitle}
      footer={
        <>
          {isOwner && collection && onEditCollection && (
            <Button
              variant="secondary"
              onClick={() => {
                onClose();
                onEditCollection(collection);
              }}
            >
              {t.profile.collectionModalEditTitle}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            {t.common.close}
          </Button>
        </>
      }
    >
      {collection && (
        <div className="space-y-5">
          <CollectionCover
            coverVariant={collection.coverVariant}
            coverUrl={collection.coverUrl}
            alt={collection.name}
            className="h-36 rounded-2xl border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.16)]"
          >
            <div className="h-full p-4 flex flex-col justify-between text-white">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  {collection.visibility === 'private' ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      {t.profile.collectionPrivateOption}
                    </>
                  ) : (
                    <>
                      <Globe className="w-3.5 h-3.5 text-[#6EE7B7]" />
                      {t.profile.collectionSpaceOption}
                    </>
                  )}
                </span>
                <span className="tabular-nums font-medium">
                  {format(t.profile.collectionItemsLabel, {
                    count: Math.max(visiblePosts.length, collection.itemsCount),
                  })}
                </span>
              </div>

              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold truncate">
                  {collection.name}
                </h3>
                {collection.ownerName && !isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigateToPath(
                        `/profile?uid=${encodeURIComponent(collection.ownerId)}`
                      );
                    }}
                    className="text-xs text-[#D7E0F2] hover:underline cursor-pointer"
                  >
                    {format(t.profile.publicCollectionsBy, {
                      name: collection.ownerName,
                      handle: collection.ownerHandle || 'user',
                    })}
                  </button>
                )}
              </div>
            </div>
          </CollectionCover>

          {collection.description && (
            <p className="text-xs sm:text-sm text-[#465473] dark:text-[#9FB0CF] leading-relaxed">
              {collection.description}
            </p>
          )}

          {/* Posts inside collection */}
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-32 rounded-2xl" />
              <Skeleton className="h-32 rounded-2xl" />
            </div>
          ) : visiblePosts.length === 0 ? (
            <p className="text-xs sm:text-sm text-[#687696] dark:text-[#8E9EBE] py-3">
              {t.profile.collectionEmptyPosts}
            </p>
          ) : (
            <div className="space-y-4">
              {visiblePosts.map((post) => (
                <div key={post.id} className="space-y-2">
                  {isOwner && (
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        variant="ghost"
                        isLoading={busyPostId === post.id}
                        leftIcon={<MinusCircle className="w-3.5 h-3.5" />}
                        onClick={() => void handleRemoveFromThis(post.id)}
                      >
                        {t.profile.collectionRemovePostBtn}
                      </Button>
                    </div>
                  )}
                  <VibeCard
                    item={post}
                    onToggleBookmark={(id) => void toggleBookmark(id)}
                    onDelete={async (id) => {
                      await deleteVibe(id);
                      setPosts((prev) => prev.filter((p) => p.id !== id));
                    }}
                    onOpenClips={() => {
                      onClose();
                      onOpenClips();
                    }}
                  />
                </div>
              ))}
            </div>
          )}

          {/* Owner Quick-Add from Saved Posts */}
          {isOwner && (
            <div className="pt-4 border-t border-[#DCE3F0] dark:border-[rgba(184,169,255,0.12)] space-y-3">
              <h4 className="font-display text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                {t.profile.collectionAddSavedTitle}
              </h4>

              {addableSavedPosts.length === 0 ? (
                <p className="text-xs text-[#687696] dark:text-[#8E9EBE]">
                  {t.profile.collectionAddSavedEmpty}
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {addableSavedPosts.map((post) => (
                    <div
                      key={post.id}
                      className="p-3 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.14)] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0C1224] dark:text-[#F1F5FB] truncate">
                          {post.title || post.content}
                        </p>
                        <p className="text-[11px] text-[#687696] dark:text-[#8E9EBE] truncate">
                          @{post.authorHandle}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        isLoading={busyPostId === post.id}
                        leftIcon={<Plus className="w-3.5 h-3.5" />}
                        onClick={() => void handleAssignToThis(post)}
                        className="shrink-0"
                      >
                        {t.profile.collectionAddPostBtn}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

interface ReportProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetProfile: UserProfile;
}

export function ReportProfileModal({
  isOpen,
  onClose,
  targetProfile,
}: ReportProfileModalProps) {
  return (
    <ReportModal
      isOpen={isOpen}
      onClose={onClose}
      targetType="user"
      targetId={targetProfile.uid}
      targetLabel={`@${targetProfile.handle}`}
    />
  );
}

interface ProfilePostDetailModalProps {
  item: VibeItem | null;
  onClose: () => void;
  onToggleBookmark: (id: string) => void;
  onDelete: (id: string) => Promise<void>;
  onOpenClips: () => void;
}

export function ProfilePostDetailModal({
  item,
  onClose,
  onToggleBookmark,
  onDelete,
  onOpenClips,
}: ProfilePostDetailModalProps) {
  const { t } = useLanguage();

  return (
    <Modal
      isOpen={Boolean(item)}
      onClose={onClose}
      title={item?.title || t.profile.postModalTitle}
      footer={
        <Button variant="secondary" onClick={onClose}>
          {t.common.close}
        </Button>
      }
    >
      {item && (
        <div className="-m-1">
          <VibeCard
            item={item}
            onToggleBookmark={onToggleBookmark}
            onDelete={async (id) => {
              await onDelete(id);
              onClose();
            }}
            onOpenClips={() => {
              onClose();
              onOpenClips();
            }}
          />
        </div>
      )}
    </Modal>
  );
}

export { Lock, Sparkles, UserPlus };
