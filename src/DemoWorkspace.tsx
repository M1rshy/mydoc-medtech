import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createDemo, type DemoData, type DemoSession, type Mutation, type Role } from './demo';
import { findDemoSession } from './demoAccess';
import { decodeDemo, encodeDemo } from './demoSnapshot';

const storageKey = 'mydoc.medtech.demo.v1';

type DemoWorkspace = {
  data: DemoData;
  ready: boolean;
  storageWarning?: string;
  session?: DemoSession;
  entryRole: Role;
  signIn: (role: Role, phone: string, credential: string) => boolean;
  signOut: (nextRole: Role) => void;
  run: (mutation: (data: DemoData) => Mutation) => Mutation;
  reset: () => void;
};

const Context = createContext<DemoWorkspace | null>(null);

export function DemoWorkspaceProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(createDemo);
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<DemoSession>();
  const [entryRole, setEntryRole] = useState<Role>('patient');
  const [storageWarning, setStorageWarning] = useState<string>();
  const current = useRef(data);
  const writes = useRef(Promise.resolve());

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const stored = await AsyncStorage.getItem(storageKey);
        if (stored !== null && active) {
          const saved = decodeDemo(stored);
          current.current = saved;
          setData(saved);
        }
      } catch {
        if (active) setStorageWarning('Не удалось загрузить предыдущие демоданные.');
      } finally {
        if (active) setReady(true);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  function commit(next: DemoData) {
    current.current = next;
    setData(next);
    const snapshot = encodeDemo(next);
    writes.current = writes.current.then(async () => {
      try {
        await AsyncStorage.setItem(storageKey, snapshot);
        setStorageWarning(undefined);
      } catch {
        setStorageWarning('Изменения работают в открытом приложении. Сохранить их на устройстве пока не удалось.');
      }
    });
  }

  function run(mutation: (data: DemoData) => Mutation): Mutation {
    const result = mutation(current.current);
    if (result.ok) commit(result.data);
    return result;
  }

  function signIn(role: Role, phone: string, credential: string): boolean {
    const account = findDemoSession(role, phone, credential);
    if (!account) return false;
    setSession(account);
    return true;
  }

  function signOut(nextRole: Role) {
    setEntryRole(nextRole);
    setSession(undefined);
  }

  return (
    <Context.Provider value={{ data, ready, storageWarning, session, entryRole, signIn, signOut, run, reset: () => commit(createDemo()) }}>
      {children}
    </Context.Provider>
  );
}

export function useDemoWorkspace(): DemoWorkspace {
  const state = useContext(Context);
  if (!state) throw new Error('Demo workspace is missing');
  return state;
}
