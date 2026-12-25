/**
 * Vibely Firestore Rules Verification Suite
 * Intended for execution with @firebase/rules-unit-testing against the Firebase Emulator.
 */
export interface DirtyPayloadCase {
  id: string;
  collection: string;
  description: string;
  expectedOutcome: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyPayloadCase[] = [
  {
    id: '01-password-in-users',
    collection: 'users/user_a',
    description: 'Attempt to store password field in Firestore user document',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { uid: 'user_a', displayName: 'Alice', handle: 'alice', password: 'secret' },
  },
  {
    id: '02-author-spoof-post',
    collection: 'posts/post_1',
    description: 'Attempt to publish post with another user authorId',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { authorId: 'user_b', content: 'Spoofed post', mood: 'Cosmic' },
  },
  {
    id: '03-shadow-field-update',
    collection: 'posts/post_1',
    description: 'Attempt shadow field injection during post update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { content: 'Updated', isFeatured: true },
  },
  {
    id: '04-counter-tampering',
    collection: 'posts/post_1',
    description: 'Attempt to inflate likesCount directly from client',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { likesCount: 99999 },
  },
  {
    id: '05-client-timestamp-forgery',
    collection: 'posts/post_1',
    description: 'Attempt to forge createdAt timestamp away from request.time',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00.000Z' },
  },
  {
    id: '06-orphan-comment',
    collection: 'comments/c_1',
    description: 'Attempt to create comment referencing non-existent post',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { postId: 'missing_post', authorId: 'user_a', text: 'Orphan' },
  },
  {
    id: '07-cross-user-saved-posts',
    collection: 'savedPosts/user_b_post_1',
    description: 'User A attempts to read User B private savedPosts document',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { userId: 'user_b', postId: 'post_1' },
  },
  {
    id: '08-message-eavesdrop',
    collection: 'messages/msg_1',
    description: 'Third party User C attempts to read private DM message',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { senderId: 'user_a', recipientId: 'user_b' },
  },
  {
    id: '09-conversation-participant-injection',
    collection: 'conversations/conv_1',
    description: 'Attempt to create conversation with > 2 participants',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { participantIds: ['user_a', 'user_b', 'user_c'], createdBy: 'user_a' },
  },
  {
    id: '10-non-admin-moderation',
    collection: 'moderation/mod_1',
    description: 'Regular user attempts to write moderation action',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { targetType: 'post', targetId: 'post_1', action: 'ban', moderatorId: 'user_a' },
  },
  {
    id: '11-report-list-scraping',
    collection: 'reports',
    description: 'Non-admin user attempts unauthenticated or unfiltered list of all reports',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { query: 'all' },
  },
  {
    id: '12-id-poisoning',
    collection: 'posts/invalid$id_with_special_chars',
    description: 'Invalid path document ID rejected by isValidId()',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { authorId: 'user_a', content: 'Valid content' },
  },
  {
    id: '13-orphan-clip-comment',
    collection: 'clipComments/cc_1',
    description: 'Attempt to comment on non-existent VibeClip',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { clipId: 'missing_clip', authorId: 'user_a', text: 'Orphan clip comment' },
  },
  {
    id: '14-cross-user-saved-clips',
    collection: 'savedClips/user_b_clip_1',
    description: 'User A attempts to read User B private savedClips document',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { userId: 'user_b', clipId: 'clip_1' },
  },
  {
    id: '15-creator-self-vote-poll',
    collection: 'clipPollVotes/poll_1_user_a',
    description: 'Poll author attempts to vote in their own clipPoll',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { pollId: 'poll_1', clipId: 'clip_1', userId: 'user_a', optionId: 'opt_0' },
  },
  {
    id: '16-poll-counter-tampering',
    collection: 'clipPolls/poll_1',
    description: 'Attempt to tamper with poll totalVotes or counts without matching atomic vote doc',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { totalVotes: 500, counts: { opt_0: 500, opt_1: 0 } },
  },
  {
    id: '17-cross-user-clip-draft',
    collection: 'clipDrafts/draft_b_1',
    description: 'User A attempts to read or modify User B private VibeClips Studio draft',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { ownerId: 'user_b', title: 'Secret draft' },
  },
  {
    id: '18-moment-selected-circle-leak',
    collection: 'moments/moment_1',
    description: 'Follower User C outside audienceUids attempts to read a selected-circle VibeMoment',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { authorId: 'user_a', visibility: 'selected', audienceUids: ['user_b'] },
  },
  {
    id: '19-moment-excessive-expiry',
    collection: 'moments/moment_2',
    description: 'Author attempts to forge past or >49h expiresAt on a timed VibeMoment',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { authorId: 'user_a', durationPreset: '24h', expiresAt: '2099-01-01T00:00:00.000Z' },
  },
];


