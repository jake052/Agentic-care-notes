'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { AppUIMessage, NodeId, NodeStatus, SessionState } from '@/lib/types';
import { DEFAULT_PERSON_NAME, DEFAULT_SHIFT_TYPE } from '@/lib/types';

type InitialState = SessionState & {
  sessionStarted: boolean;
  currentScreen: 'start' | 'chat' | 'timetable';
  activeNodeId: NodeId | null;
};

function buildInitialState(): InitialState {
  return {
    personName: DEFAULT_PERSON_NAME,
    shiftType: DEFAULT_SHIFT_TYPE,
    nodeStatuses: { 'personal-care': 'incomplete', meals: 'incomplete', activities: 'incomplete' },
    nodeMessages: { 'personal-care': [], meals: [], activities: [] },
    handoverAnswer: null,
    sessionStarted: false,
    currentScreen: 'start',
    activeNodeId: null,
  };
}

export type SessionContextValue = InitialState & {
  setPersonName: (name: string) => void;
  setShiftType: (shift: string) => void;
  setNodeStatus: (nodeId: NodeId, status: NodeStatus) => void;
  setNodeMessages: (nodeId: NodeId, messages: AppUIMessage[]) => void;
  setHandoverAnswer: (answer: string | null) => void;
  startSession: () => void;
  resetSession: () => void;
  navigateTo: (screen: 'start' | 'chat' | 'timetable', nodeId?: NodeId) => void;
};

export const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<InitialState>(buildInitialState);

  const setPersonName = useCallback((personName: string) => {
    setState((prev) => ({ ...prev, personName }));
  }, []);

  const setShiftType = useCallback((shiftType: string) => {
    setState((prev) => ({ ...prev, shiftType }));
  }, []);

  const setNodeStatus = useCallback((nodeId: NodeId, status: NodeStatus) => {
    setState((prev) => ({
      ...prev,
      nodeStatuses: { ...prev.nodeStatuses, [nodeId]: status },
    }));
  }, []);

  const setNodeMessages = useCallback((nodeId: NodeId, messages: AppUIMessage[]) => {
    setState((prev) => ({
      ...prev,
      nodeMessages: { ...prev.nodeMessages, [nodeId]: messages },
    }));
  }, []);

  const setHandoverAnswer = useCallback((handoverAnswer: string | null) => {
    setState((prev) => ({ ...prev, handoverAnswer }));
  }, []);

  const startSession = useCallback(() => {
    setState((prev) => ({ ...prev, sessionStarted: true }));
  }, []);

  // SESS-04: reset clears ALL state, restores defaults.
  const resetSession = useCallback(() => {
    setState(buildInitialState());
  }, []);

  const navigateTo = useCallback(
    (screen: 'start' | 'chat' | 'timetable', nodeId?: NodeId) => {
      setState((prev) => ({
        ...prev,
        currentScreen: screen,
        activeNodeId: nodeId ?? null,
      }));
    },
    [],
  );

  const value = useMemo<SessionContextValue>(
    () => ({
      ...state,
      setPersonName,
      setShiftType,
      setNodeStatus,
      setNodeMessages,
      setHandoverAnswer,
      startSession,
      resetSession,
      navigateTo,
    }),
    [state, setPersonName, setShiftType, setNodeStatus, setNodeMessages, setHandoverAnswer, startSession, resetSession, navigateTo,],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSession must be used inside <SessionProvider>');
  }
  return ctx;
}
