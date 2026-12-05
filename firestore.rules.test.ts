/**
 * Vartallap Firestore Security Rules Verification Spec
 * Verifies all 12 Dirty Dozen adversarial payloads against DRAFT_firestore.rules / firestore.rules.
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  actorUid: string;
  emailVerified: boolean;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const DIRTY_DOZEN_CASES: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Message Create',
    actorUid: 'userB',
    emailVerified: true,
    operation: 'create',
    path: '/conversations/dm_userA_userB/messages/msg1',
    payload: {
      id: 'msg1',
      senderId: 'userA',
      senderName: 'User A',
      senderPhoto: '',
      text: 'Spoofed message',
      replyToId: '',
      replyToPreview: '',
      edited: false,
      deleted: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Update with Ghost Field',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'update',
    path: '/directory/userA',
    payload: {
      uid: 'userA',
      displayName: 'Aman',
      handle: 'amankumar',
      bio: 'Hello',
      photoURL: '',
      discoverable: true,
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'PII Blanket Read on Private User Info',
    actorUid: 'userB',
    emailVerified: true,
    operation: 'get',
    path: '/users/userA/private/info',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Non-Member Message List Read',
    actorUid: 'userC',
    emailVerified: true,
    operation: 'list',
    path: '/conversations/dm_userA_userB/messages',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Client-Forged Timestamp',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: '/conversations/dm_userA_userB/messages/msg2',
    payload: {
      id: 'msg2',
      senderId: 'userA',
      senderName: 'User A',
      senderPhoto: '',
      text: 'Backdated',
      replyToId: '',
      replyToPreview: '',
      edited: false,
      deleted: false,
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Terminal State Breach on Deleted Message',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'update',
    path: '/conversations/dm_userA_userB/messages/deletedMsg',
    payload: {
      text: 'Restored',
      edited: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'ID Poisoning with Invalid Characters',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: '/conversations/invalid$id*poison/messages/msg3',
    payload: {
      id: 'msg3',
      senderId: 'userA',
      text: 'Poison',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Value Poisoning Over 2000 Chars',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: '/conversations/dm_userA_userB/messages/msg4',
    payload: {
      id: 'msg4',
      senderId: 'userA',
      senderName: 'User A',
      senderPhoto: '',
      text: 'x'.repeat(2500),
      replyToId: '',
      replyToPreview: '',
      edited: false,
      deleted: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Unauthorized Handle Hijack',
    actorUid: 'userB',
    emailVerified: true,
    operation: 'delete',
    path: '/handles/amankumar',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Non-Admin Group Title Rename',
    actorUid: 'userB',
    emailVerified: true,
    operation: 'update',
    path: '/conversations/group_1',
    payload: {
      title: 'Hijacked Group',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unverified Email Write Attempt',
    actorUid: 'userUnverified',
    emailVerified: false,
    operation: 'create',
    path: '/conversations/dm_userA_userUnverified/messages/msg5',
    payload: {
      id: 'msg5',
      senderId: 'userUnverified',
      text: 'Unverified',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Blanket Conversation Collection Scrape',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'list',
    path: '/conversations',
    expected: 'PERMISSION_DENIED',
  },
];
