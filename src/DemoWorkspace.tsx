import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Image, StyleSheet, Text, View } from 'react-native';
import type { Pair } from './standWire';
import { shouldReenter } from './session';
import { color } from './theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createDemo, selectDoctorBranch, type BranchId, type DemoData, type DemoSession, type Mutation, type Role } from './demo';
import { findDemoSession } from './demoAccess';
import { deviceStore, type SaveStatus } from './deviceStore';

type Mode='loading'|'unavailable'|'damaged'|'temporary'|'ready';

type DemoWorkspace = {
  data: DemoData;
  ready: boolean;
  pair?: Pair;
  setPair: (pair: Pair | undefined) => void;
  mode: Mode;
  retryLoad: () => void;
  retrySave: () => void;
  openTemporary: () => void;
  saveStatus: SaveStatus;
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
  const [mode,setMode] = useState<Mode>('loading');
  const [loadId,setLoadId] = useState(0);
  const [saveStatus,setSaveStatus] = useState<SaveStatus>('idle');
  const [store] = useState(()=>deviceStore(AsyncStorage,setSaveStatus));
  const ready=mode!=='loading';
  const [session, setSession] = useState<DemoSession>();
  const [pair,setPair] = useState<Pair>();
  const [entryRole, setEntryRole] = useState<Role>('patient');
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
          setPair(undefined);
          setExpired(true);
        }
        since = undefined;
        setCovered(false);
      }
    });
    return () => listener.remove();
  }, [role]);
  const current = useRef(data);
  useEffect(() => {
    let active = true;
    void store.load().then(result => {
      if (!active) return;
      if (result.mode === 'ready') {
        current.current = result.data;
        setData(result.data);
      }
      setMode(result.mode);
    });
    return () => { active = false; };
  }, [loadId, store]);

  function commit(next: DemoData) {
    current.current = next;
    setData(next);
    void store.save(next);
  }

  function retryLoad() {
    setMode('loading');
    setLoadId(id=>id+1);
  }
  function openTemporary() {
    store.temporary();
    setMode('temporary');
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
    setPair(undefined);
    setSession(undefined);
  }

  return (
    <Context.Provider value={{ data, ready, pair, setPair, mode, retryLoad, retrySave: store.retry, openTemporary, saveStatus, expired, session, entryRole, signIn, signOut, changeBranch, run, reset: () => commit(createDemo()) }}>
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
