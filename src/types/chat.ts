import type { Timestamp } from 'firebase/firestore';

export type ChatType = 'direct' | 'group';

export interface PublicProfile {
  uid: string;
  displayName: string;
  handle: string;
  bio: string;
  photoURL: string;
  discoverable: boolean;
  updatedAt: Timestamp;
}

export interface UserChat {
  conversationId: string;
  type: ChatType;
  title: string;
  peerUid: string;
  peerHandle: string;
  peerPhoto: string;
  lastMessageText: string;
  lastMessageSenderId: string;
  lastMessageAt: Timestamp;
  unreadCount: number;
  muted: boolean;
  archived: boolean;
  updatedAt: Timestamp;
}

export interface Conversation {
  id: string;
  type: ChatType;
  title: string;
  createdBy: string;
  memberCount: number;
  lastMessageText: string;
  lastMessageSenderId: string;
  lastMessageAt: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ConversationMember {
  uid: string;
  role: 'admin' | 'member';
  displayName: string;
  handle: string;
  photoURL: string;
  joinedAt: Timestamp;
  lastReadAt: Timestamp;
}

export interface Message {
  id: string;
  senderId: string;
  senderName: string;
  senderPhoto: string;
  text: string;
  replyToId: string;
  replyToPreview: string;
  edited: boolean;
  deleted: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
