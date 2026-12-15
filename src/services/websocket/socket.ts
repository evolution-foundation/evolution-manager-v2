import { io, Socket } from "socket.io-client";

// Store active sockets
const activeSockets = new Map<string, Socket>();

export interface WebSocketConnection {
  on: (event: string, callback: (data: any) => void) => void;
  off: (event: string) => void;
  connect: () => void;
  disconnect: () => void;
}

// Servers whose socket could not connect. Evolution API ships with WEBSOCKET_ENABLED=false, and
// then there is no socket.io endpoint to reach: the Manager retried (and logged an error for every
// attempt) each time a page with live updates was opened. After a failed connection, live updates
// stay off for that server until the page is reloaded.
const unavailableServers = new Set<string>();

// Servers whose socket connected at least once in this page. For them a failed connection is an
// outage, not a missing websocket: socket.io keeps reconnecting on its own.
const connectedServers = new Set<string>();

const inertConnection: WebSocketConnection = {
  on: () => {},
  off: () => {},
  connect: () => {},
  disconnect: () => {},
};

export const connectSocket = (serverUrl: string): WebSocketConnection => {
  if (unavailableServers.has(serverUrl)) return inertConnection;

  // Check if socket already exists for this URL
  if (activeSockets.has(serverUrl)) {
    const existingSocket = activeSockets.get(serverUrl)!;
    return createSocketWrapper(existingSocket, serverUrl);
  }

  // Create new socket connection
  const socket = io(serverUrl, {
    transports: ["websocket", "polling"],
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
    timeout: 20000,
  });

  // Store socket
  activeSockets.set(serverUrl, socket);

  // Set up connection event handlers
  socket.on("connect", () => {
    connectedServers.add(serverUrl);
    console.log(`✅ WebSocket connected to ${serverUrl}`);
  });

  socket.on("disconnect", (reason) => {
    console.log(`❌ WebSocket disconnected from ${serverUrl}:`, reason);
  });

  socket.on("connect_error", (error) => {
    if (connectedServers.has(serverUrl)) return;
    unavailableServers.add(serverUrl);
    socket.io.reconnection(false);
    socket.disconnect();
    activeSockets.delete(serverUrl);
    console.warn(
      `WebSocket could not connect to ${serverUrl} (${error.message}). Live updates are off until the page is reloaded. Possible causes: WEBSOCKET_ENABLED is not true on the server, the server rejected this client (see WEBSOCKET_ALLOWED_HOSTS), or a network or proxy problem.`,
    );
  });

  socket.on("reconnect", (attemptNumber) => {
    console.log(`🔄 WebSocket reconnected to ${serverUrl} after ${attemptNumber} attempts`);
  });

  socket.on("reconnect_error", (error) => {
    console.error(`🔄❌ WebSocket reconnection error to ${serverUrl}:`, error);
  });

  return createSocketWrapper(socket, serverUrl);
};

export const disconnectSocket = (connection: WebSocketConnection | Socket): void => {
  // Find and remove from active sockets
  for (const [url, socket] of activeSockets.entries()) {
    if (socket === connection || (connection as any)._socket === socket) {
      console.log(`🔌 Disconnecting socket for ${url}`);
      socket.disconnect();
      activeSockets.delete(url);
      break;
    }
  }
};

// Create a wrapper that provides a consistent interface
const createSocketWrapper = (socket: Socket, serverUrl: string): WebSocketConnection => {
  return {
    on: (event: string, callback: (data: any) => void) => {
      socket.on(event, callback);
    },
    off: (event: string) => {
      socket.off(event);
    },
    connect: () => {
      if (!socket.connected && !unavailableServers.has(serverUrl)) {
        socket.connect();
      }
    },
    disconnect: () => {
      socket.disconnect();
    },
  };
};

// Cleanup function to disconnect all sockets
export const disconnectAllSockets = (): void => {
  console.log("🧹 Disconnecting all websockets...");
  for (const [url, socket] of activeSockets.entries()) {
    console.log(`🔌 Disconnecting socket for ${url}`);
    socket.disconnect();
  }
  activeSockets.clear();
};

// Export for debugging
export const getActiveSockets = () => activeSockets;
