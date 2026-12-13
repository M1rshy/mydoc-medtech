import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Image, StyleSheet, Text, View } from 'react-native';
import { shouldReenter } from './session';
import { color } from './theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createDemo, selectDoctorBranch, type BranchId, type DemoData, type DemoSession, type Mutation, type Role } from './demo';
import { findDemoSession } from './demoAccess';
import { decodeDemo, encodeDemo } from './demoSnapshot';

const storageKey = 'mydoc.medtech.demo.v1';

type DemoWorkspace = {
  data: DemoData;
  ready: boolean;
  storageWarning?: string;
  expired: boolean;
  session?: DemoSession;
  entryRole: Role;
  changeBranch: (id: BranchId) => void;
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
  const [expired, setExpired] = useState(false);
  const [covered, setCovered] = useState(false);
  const role = session?.role;

  useEffect(() => {
    if (!role) return;
    let since: number | undefined;
    const listener = AppState.addEventListener('change', state => {
      if (state !== 'active') {
        since ??= Date.now();
        setCovered(true);
      } else {
        if (shouldReenter(since, Date.now())) {
          setEntryRole(role);
          setSession(undefined);
          setExpired(true);
        }
        since = undefined;
        setCovered(false);
      }
    });
    return () => listener.remove();
  }, [role]);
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
    setExpired(false);
    setCovered(false);
    setSession(account);
    return true;
  }

  function changeBranch(id: BranchId) {
    setSession(active => selectDoctorBranch(active, id) ?? active);
  }

  function signOut(nextRole: Role) {
    setCovered(false);
    setExpired(false);
    setEntryRole(nextRole);
    setSession(undefined);
  }

  return (
    <Context.Provider value={{ data, ready, storageWarning, expired, session, entryRole, signIn, signOut, changeBranch, run, reset: () => commit(createDemo()) }}>
      {children}
      {covered && !!session && (
        <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, {
          backgroundColor: color.background, alignItems: 'center', justifyContent: 'center', gap: 12, zIndex: 100,
        }]}>
          <Image source={require('../assets/icon.png')} style={{ width: 64, height: 64, borderRadius: 16 }} accessible={false} />
          <Text style={{ fontWeight: '700', color: color.accent, fontSize: 20 }}>MyDoc</Text>
        </View>
      )}
    </Context.Provider>
  );
}

export function useDemoWorkspace(): DemoWorkspace {
  const state = useContext(Context);
  if (!state) throw new Error('Demo workspace is missing');
  return state;
}
