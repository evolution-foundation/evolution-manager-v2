import { Key } from "@/types/evolution.types";

type KeyLike = Partial<Key> | null | undefined;

type ChatLike = {
  remoteJid: string;
  pushName?: string | null;
  lastMessage?: { key?: KeyLike } | null;
  /** Chats built from websocket events spread the message into the chat, so they carry its key. */
  key?: KeyLike;
};

type TFn = (key: string) => string;

const jidUser = (jid: string): string => jid.split("@")[0];

/**
 * Business-scoped user ID of the Cloud API (`US.13491208655302741918`, or `US.ENT.<id>` for a
 * parent BSUID): the country code, a period and an alphanumeric ID, with no `@`. Meta sends it
 * instead of the phone number for users who adopted a username.
 */
export const isBsuid = (remoteJid: string): boolean => /^[A-Z]{2}\.(?:ENT\.)?[A-Za-z0-9]+$/.test(remoteJid);

/** A person whose phone number is not in the JID: a WhatsApp LID (`<id>@lid`) or a Cloud API BSUID. */
export const isHiddenNumberJid = (remoteJid: string): boolean => remoteJid.endsWith("@lid") || isBsuid(remoteJid);

/** Chats with a person (not a group): phone-number JIDs, LIDs and BSUIDs. */
export const isContactJid = (remoteJid: string): boolean => remoteJid.includes("@s.whatsapp.net") || isHiddenNumberJid(remoteJid);

/** WhatsApp sends the username with and without its `@`: always show it with one. */
const formatUsername = (raw: unknown): string => {
  const username = typeof raw === "string" ? raw.trim().replace(/^@+/, "") : "";
  return username ? `@${username}` : "";
};

const asString = (value: unknown): string => (typeof value === "string" ? value : "");

/** A key without `remoteJid` (e.g. `lastMessage.key`) is the chat's; otherwise it must name it. */
const belongsTo = (key: KeyLike, remoteJid: string): boolean => !key?.remoteJid || key.remoteJid === remoteJid || key.remoteJidAlt === remoteJid;

/**
 * What is known about the other side of a chat, from the message keys (Baileys puts the peer's
 * username in `key.remoteJidUsername` and, for a LID chat, its phone JID in `key.remoteJidAlt`).
 * Newest first: the chat's own key (websocket), its `lastMessage`, then the given keys. Keys of
 * another chat are ignored. `identifier` is the phone number (the group ID for groups), never a
 * LID or a BSUID.
 */
export const chatDetails = (chat: ChatLike, keys: KeyLike[] = []): { username: string; identifier: string } => {
  const allKeys = [chat.key, chat.lastMessage?.key, ...keys].filter((k) => k && belongsTo(k, chat.remoteJid));
  const username = allKeys.map((k) => formatUsername(k?.remoteJidUsername)).find(Boolean) ?? "";

  if (!isHiddenNumberJid(chat.remoteJid)) return { username, identifier: jidUser(chat.remoteJid) };

  const phoneJid = allKeys.map((k) => asString(k?.remoteJidAlt)).find((jid) => jid.endsWith("@s.whatsapp.net"));
  return { username, identifier: phoneJid ? jidUser(phoneJid) : "" };
};

/**
 * Evolution API stores the JID's user part as the contact name when WhatsApp sends none
 * (`contact.id.split("@")[0]`): for a LID or a BSUID that is an ID, not a name.
 */
const contactName = (chat: ChatLike): string => {
  const name = asString(chat.pushName).trim();
  if (name === jidUser(chat.remoteJid)) return "";
  if (isHiddenNumberJid(chat.remoteJid) && /^[+\d\s]+$/.test(name)) return "";
  return name;
};

/** First line: the account name, else the username, else the phone number. Never a LID or a BSUID. */
export const chatTitle = (chat: ChatLike, details: { username: string; identifier: string }, t: TFn): string =>
  contactName(chat) || details.username || details.identifier || t("chat.contact.unidentified");

/**
 * Second line, three cases:
 * - no username: the phone number, as before;
 * - username and phone number: both;
 * - username without phone number: the username (unless it is already the first line).
 * When the phone number or username is unknown, it says they were not retrieved: the person has
 * one or the other, the Manager just did not receive it.
 */
export const chatSubtitle = (details: { username: string; identifier: string }, title: string, t: TFn): string => {
  const { username, identifier } = details;
  if (!username) return identifier || t("chat.contact.notRetrieved");
  if (identifier) return `${identifier} · ${username}`;
  return username === title ? t("chat.contact.phoneNotRetrieved") : username;
};
