import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { ConversationMember, PublicProfile } from '../types/chat';

export const LIMITS = {
  DISPLAY_NAME_MAX: 60,
  HANDLE_MIN: 3,
  HANDLE_MAX: 30,
  BIO_MAX: 160,
  PHOTO_URL_MAX: 500,
  TITLE_MAX: 80,
  MESSAGE_TEXT_MAX: 2000,
  PREVIEW_MAX: 240,
  REPLY_PREVIEW_MAX: 140,
  HANDLE_REGEX: /^[a-z0-9_]{3,30}$/,
  ID_REGEX: /^[a-zA-Z0-9_-]{1,128}$/,
};

export function normalizeHandle(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, LIMITS.HANDLE_MAX);
}

function makeDefaultHandle(user: User): string {
  const baseSource = user.displayName || user.email?.split('@')[0] || 'member';
  let base = normalizeHandle(baseSource);
  if (base.length < LIMITS.HANDLE_MIN) {
    base = `${base}_user`.slice(0, LIMITS.HANDLE_MAX);
  }
  const suffix = user.uid.slice(0, 4).toLowerCase().replace(/[^a-z0-9]/g, 'x');
  return `${base.slice(0, LIMITS.HANDLE_MAX - 5)}_${suffix}`;
}

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function randomId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export async function ensureUserAccount(user: User): Promise<PublicProfile> {
  const privatePath = `users/${user.uid}/private/info`;
  const directoryPath = `directory/${user.uid}`;

  try {
    const privateRef = doc(db, 'users', user.uid, 'private', 'info');
    const privateSnap = await getDoc(privateRef);
    if (!privateSnap.exists()) {
      await setDoc(privateRef, {
        uid: user.uid,
        email: (user.email || '').slice(0, 254),
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  try {
    const profileRef = doc(db, 'directory', user.uid);
    const profileSnap = await getDoc(profileRef);
    if (profileSnap.exists()) {
      return profileSnap.data() as PublicProfile;
    }

    let candidateHandle = makeDefaultHandle(user);
    const handleSnap = await getDoc(doc(db, 'handles', candidateHandle));
    if (handleSnap.exists()) {
      candidateHandle = `${candidateHandle.slice(0, 22)}_${Date.now().toString(36).slice(-5)}`;
    }

    const displayName = clampString(user.displayName || 'Vartallap User', LIMITS.DISPLAY_NAME_MAX) || 'Vartallap User';
    const photoURL = (user.photoURL || '').slice(0, LIMITS.PHOTO_URL_MAX);

    const batch = writeBatch(db);
    batch.set(doc(db, 'handles', candidateHandle), {
      handle: candidateHandle,
      uid: user.uid,
      updatedAt: serverTimestamp(),
    });
    batch.set(profileRef, {
      uid: user.uid,
      displayName,
      handle: candidateHandle,
      bio: 'Available on Vartallap',
      photoURL,
      discoverable: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const createdSnap = await getDoc(profileRef);
    return createdSnap.data() as PublicProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, directoryPath);
  }
}

export async function updateUserProfile(
  current: PublicProfile,
  updates: {
    displayName: string;
    handle: string;
    bio: string;
    discoverable: boolean;
  }
): Promise<PublicProfile> {
  const cleanName = clampString(updates.displayName, LIMITS.DISPLAY_NAME_MAX);
  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }

  const cleanHandle = normalizeHandle(updates.handle);
  if (!LIMITS.HANDLE_REGEX.test(cleanHandle)) {
    throw new Error('Handle must be 3-30 lowercase letters, numbers, or underscores.');
  }

  const cleanBio = clampString(updates.bio, LIMITS.BIO_MAX);
  const directoryPath = `directory/${current.uid}`;

  try {
    const batch = writeBatch(db);
    if (cleanHandle !== current.handle) {
      const targetHandleRef = doc(db, 'handles', cleanHandle);
      const existingHandle = await getDoc(targetHandleRef);
      if (existingHandle.exists() && existingHandle.data().uid !== current.uid) {
        throw new Error(`@${cleanHandle} is already taken.`);
      }
      batch.set(targetHandleRef, {
        handle: cleanHandle,
        uid: current.uid,
        updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'handles', current.handle));
    }

    batch.update(doc(db, 'directory', current.uid), {
      displayName: cleanName,
      handle: cleanHandle,
      bio: cleanBio,
      discoverable: updates.discoverable,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    const updatedSnap = await getDoc(doc(db, 'directory', current.uid));
    return updatedSnap.data() as PublicProfile;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('already taken') || error.message.includes('Handle must'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, directoryPath);
  }
}

export async function fetchDirectoryProfiles(excludeUid: string): Promise<PublicProfile[]> {
  const path = 'directory';
  try {
    const q = query(
      collection(db, path),
      where('discoverable', '==', true),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as PublicProfile)
      .filter((p) => p.uid !== excludeUid)
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function lookupProfileByHandle(rawHandle: string): Promise<PublicProfile | null> {
  const cleanHandle = normalizeHandle(rawHandle);
  if (!LIMITS.HANDLE_REGEX.test(cleanHandle)) {
    return null;
  }

  try {
    const handleSnap = await getDoc(doc(db, 'handles', cleanHandle));
    if (!handleSnap.exists()) {
      return null;
    }
    const uid = handleSnap.data().uid as string;
    const profileSnap = await getDoc(doc(db, 'directory', uid));
    return profileSnap.exists() ? (profileSnap.data() as PublicProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `handles/${cleanHandle}`);
  }
}

export async function startDirectChat(
  me: PublicProfile,
  peer: PublicProfile
): Promise<string> {
  const sorted = [me.uid, peer.uid].sort();
  const convId = `dm_${sorted[0]}_${sorted[1]}`;

  try {
    const myChatRef = doc(db, 'users', me.uid, 'chats', convId);
    const myChatSnap = await getDoc(myChatRef);
    if (myChatSnap.exists()) {
      const data = myChatSnap.data();
      if (data.archived) {
        await updateDoc(myChatRef, {
          archived: false,
          updatedAt: serverTimestamp(),
        });
      }
      return convId;
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'conversations', convId), {
      id: convId,
      type: 'direct',
      title: '',
      createdBy: me.uid,
      memberCount: 2,
      lastMessageText: '',
      lastMessageSenderId: '',
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'conversations', convId, 'members', me.uid), {
      uid: me.uid,
      role: 'admin',
      displayName: me.displayName,
      handle: me.handle,
      photoURL: me.photoURL,
      joinedAt: serverTimestamp(),
      lastReadAt: serverTimestamp(),
    });

    batch.set(doc(db, 'conversations', convId, 'members', peer.uid), {
      uid: peer.uid,
      role: 'member',
      displayName: peer.displayName,
      handle: peer.handle,
      photoURL: peer.photoURL,
      joinedAt: serverTimestamp(),
      lastReadAt: serverTimestamp(),
    });

    batch.set(myChatRef, {
      conversationId: convId,
      type: 'direct',
      title: clampString(peer.displayName, LIMITS.TITLE_MAX),
      peerUid: peer.uid,
      peerHandle: peer.handle,
      peerPhoto: peer.photoURL,
      lastMessageText: '',
      lastMessageSenderId: '',
      lastMessageAt: serverTimestamp(),
      unreadCount: 0,
      muted: false,
      archived: false,
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', peer.uid, 'chats', convId), {
      conversationId: convId,
      type: 'direct',
      title: clampString(me.displayName, LIMITS.TITLE_MAX),
      peerUid: me.uid,
      peerHandle: me.handle,
      peerPhoto: me.photoURL,
      lastMessageText: '',
      lastMessageSenderId: '',
      lastMessageAt: serverTimestamp(),
      unreadCount: 0,
      muted: false,
      archived: false,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return convId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `conversations/${convId}`);
  }
}

export async function createGroupChat(
  me: PublicProfile,
  rawTitle: string,
  peers: PublicProfile[]
): Promise<string> {
  const title = clampString(rawTitle, LIMITS.TITLE_MAX);
  if (!title) {
    throw new Error('Please enter a group name.');
  }
  const uniquePeers = peers.filter((p) => p.uid !== me.uid).slice(0, 48);
  if (uniquePeers.length === 0) {
    throw new Error('Select at least one person for the group.');
  }

  const convId = randomId('grp');
  const allMembers = [me, ...uniquePeers];

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'conversations', convId), {
      id: convId,
      type: 'group',
      title,
      createdBy: me.uid,
      memberCount: allMembers.length,
      lastMessageText: `${me.displayName} created "${title}"`,
      lastMessageSenderId: me.uid,
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const member of allMembers) {
      batch.set(doc(db, 'conversations', convId, 'members', member.uid), {
        uid: member.uid,
        role: member.uid === me.uid ? 'admin' : 'member',
        displayName: member.displayName,
        handle: member.handle,
        photoURL: member.photoURL,
        joinedAt: serverTimestamp(),
        lastReadAt: serverTimestamp(),
      });

      batch.set(doc(db, 'users', member.uid, 'chats', convId), {
        conversationId: convId,
        type: 'group',
        title,
        peerUid: '',
        peerHandle: '',
        peerPhoto: '',
        lastMessageText: `${me.displayName} created "${title}"`.slice(0, LIMITS.PREVIEW_MAX),
        lastMessageSenderId: me.uid,
        lastMessageAt: serverTimestamp(),
        unreadCount: member.uid === me.uid ? 0 : 1,
        muted: false,
        archived: false,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return convId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `conversations/${convId}`);
  }
}

export async function sendMessage(
  convId: string,
  sender: PublicProfile,
  rawText: string,
  members: ConversationMember[],
  replyTo?: { id: string; text: string; senderName: string } | null
): Promise<void> {
  const text = clampString(rawText, LIMITS.MESSAGE_TEXT_MAX);
  if (!text) return;

  const msgId = randomId('msg');
  const preview = text.replace(/\s+/g, ' ').slice(0, LIMITS.PREVIEW_MAX);
  const replyToId = replyTo ? replyTo.id.slice(0, 128) : '';
  const replyToPreview = replyTo
    ? `${replyTo.senderName}: ${replyTo.text}`.replace(/\s+/g, ' ').slice(0, LIMITS.REPLY_PREVIEW_MAX)
    : '';

  const messagePath = `conversations/${convId}/messages/${msgId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'conversations', convId, 'messages', msgId), {
      id: msgId,
      senderId: sender.uid,
      senderName: sender.displayName,
      senderPhoto: sender.photoURL,
      text,
      replyToId,
      replyToPreview,
      edited: false,
      deleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'conversations', convId), {
      lastMessageText: preview,
      lastMessageSenderId: sender.uid,
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    let activeMembers = members;
    if (activeMembers.length === 0) {
      const membersSnap = await getDocs(
        query(collection(db, 'conversations', convId, 'members'), limit(50))
      );
      activeMembers = membersSnap.docs.map((d) => d.data() as ConversationMember);
    }

    const recipientUids = new Set(activeMembers.map((m) => m.uid));
    recipientUids.add(sender.uid);

    for (const memberUid of recipientUids) {
      batch.update(doc(db, 'users', memberUid, 'chats', convId), {
        lastMessageText: preview,
        lastMessageSenderId: sender.uid,
        lastMessageAt: serverTimestamp(),
        unreadCount: memberUid === sender.uid ? 0 : increment(1),
        archived: false,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, messagePath);
  }
}

export async function editMessage(
  convId: string,
  messageId: string,
  rawText: string
): Promise<void> {
  const text = clampString(rawText, LIMITS.MESSAGE_TEXT_MAX);
  if (!text) return;
  const path = `conversations/${convId}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'conversations', convId, 'messages', messageId), {
      text,
      edited: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMessage(
  convId: string,
  messageId: string
): Promise<void> {
  const path = `conversations/${convId}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'conversations', convId, 'messages', messageId), {
      text: 'Message deleted',
      deleted: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markChatRead(uid: string, convId: string): Promise<void> {
  const path = `users/${uid}/chats/${convId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'chats', convId), {
      unreadCount: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleMuteChat(
  uid: string,
  convId: string,
  muted: boolean
): Promise<void> {
  const path = `users/${uid}/chats/${convId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'chats', convId), {
      muted,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleArchiveChat(
  uid: string,
  convId: string,
  archived: boolean
): Promise<void> {
  const path = `users/${uid}/chats/${convId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'chats', convId), {
      archived,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function renameGroupConversation(
  uid: string,
  convId: string,
  rawTitle: string
): Promise<void> {
  const title = clampString(rawTitle, LIMITS.TITLE_MAX);
  if (!title) return;
  const path = `conversations/${convId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'conversations', convId), {
      title,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid, 'chats', convId), {
      title,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadThemePreference(uid: string): Promise<'light' | 'dark' | null> {
  const path = `users/${uid}/private/preferences`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'preferences'));
    if (!snap.exists()) return null;
    const theme = snap.data().theme;
    return theme === 'dark' || theme === 'light' ? theme : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveThemePreference(uid: string, theme: 'light' | 'dark'): Promise<void> {
  const path = `users/${uid}/private/preferences`;
  try {
    await setDoc(doc(db, 'users', uid, 'private', 'preferences'), {
      theme,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
