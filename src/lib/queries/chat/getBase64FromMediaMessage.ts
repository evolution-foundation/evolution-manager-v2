import { useQuery } from "@tanstack/react-query";

import { Message } from "@/types/evolution.types";

import { api } from "../api";

interface IParams {
  instanceName: string;
  message: Message;
}

export type GetBase64FromMediaMessageResponse = {
  base64?: string | null;
  mimetype?: string | null;
};

const queryKey = (params: { instanceName?: string; id?: string }) => ["chats", "getBase64FromMediaMessage", JSON.stringify(params)];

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
    queryKey: queryKey({ instanceName, id: message?.key?.id }),
    queryFn: () => getBase64FromMediaMessage({ instanceName: instanceName!, message: message! }),
    enabled: enabled && !!instanceName && !!message?.key?.id,
    // A message's file does not change, and a failed download (expired or deleted on the
    // server) would fail again: no refetch, no retry.
    staleTime: Infinity,
    retry: false,
  });
