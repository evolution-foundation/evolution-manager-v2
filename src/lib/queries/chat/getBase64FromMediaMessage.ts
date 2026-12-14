import { useQuery } from "@tanstack/react-query";
import { AxiosError } from "axios";

import { Message } from "@/types/evolution.types";

import { api } from "../api";
import { getToken, TOKEN_ID } from "../token";

interface IParams {
  instanceName: string;
  message: Message;
}

export type GetBase64FromMediaMessageResponse = {
  base64?: string | null;
  mimetype?: string | null;
};

// The key names the server and the whole message identity: a message ID is only unique within its
// chat and sender, and the cache outlives a login to another server.
const queryKey = (instanceName?: string, message?: Message) => [
  "chats",
  "getBase64FromMediaMessage",
  JSON.stringify({
    apiUrl: getToken(TOKEN_ID.API_URL),
    instanceName,
    remoteJid: message?.key?.remoteJid,
    fromMe: message?.key?.fromMe,
    id: message?.key?.id,
  }),
];

// One more try for network errors and 5xx answers. A 4xx would fail again: the API answers 400 when
// the file can no longer be downloaded (expired on WhatsApp's or Meta's servers).
const retryTransientErrors = (failureCount: number, error: unknown): boolean => failureCount < 1 && !(error instanceof AxiosError && error.response && error.response.status < 500);

/**
 * Downloads the file of a media message through Evolution API: Baileys decrypts it from
 * WhatsApp's servers with the stored media key, the Cloud API fetches it from Meta by its ID.
 * The whole stored message is sent, as both channels accept it.
 */
export const getBase64FromMediaMessage = async ({ instanceName, message }: IParams) => {
  const response = await api.post<GetBase64FromMediaMessageResponse>(`/chat/getBase64FromMediaMessage/${instanceName}`, { message });
  return response.data;
};

export const useGetBase64FromMediaMessage = ({ instanceName, message, enabled = true }: Partial<IParams> & { enabled?: boolean }) =>
  useQuery<GetBase64FromMediaMessageResponse>({
    queryKey: queryKey(instanceName, message),
    queryFn: () => getBase64FromMediaMessage({ instanceName: instanceName!, message: message! }),
    enabled: enabled && !!instanceName && !!message?.key?.id,
    // A message's file does not change: once downloaded it is never refetched. A failed download is
    // not repeated on every mount or window focus either; it is tried again once its cache entry is
    // dropped (five minutes after the conversation is closed) or when the connection comes back.
    staleTime: Infinity,
    retry: retryTransientErrors,
    retryOnMount: false,
    refetchOnWindowFocus: false,
  });
