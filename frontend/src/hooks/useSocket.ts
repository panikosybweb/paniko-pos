'use client';
import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { WS_URL } from '@/lib/utils';

let globalSocket: Socket | null = null;

export function getSocket(): Socket | null {
  return globalSocket;
}

export function useSocket() {
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!globalSocket) {
      globalSocket = io(WS_URL, { transports: ['websocket', 'polling'] });
    }
    socketRef.current = globalSocket;

    return () => {
      // Don't disconnect - keep alive for other components
    };
  }, []);

  return socketRef.current;
}
