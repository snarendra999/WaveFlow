import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  apiChangePassword,
  apiClaimMigratedAccount,
  apiCreateOrg,
  apiGetSession,
  apiJoinOrg,
  apiRotateInviteCode,
  apiSignIn,
  apiSignOut,
  apiUpdatePermissions,
  isBackendConfigured,
} from '../lib/apiClient';
import type { ThemeMode } from '../theme/tokens';

export type EnteredBy = 'Owner' | 'Helper';

export interface MemberProfile {
  user_id?: string;
  unit_id: string;
  org_name: string;
  invite_code: string;
  username: string;
  role: EnteredBy;
  email: string;
  helper_can_view_finance?: boolean;
  helper_can_delete?: boolean;
}

interface AuthContextValue {
  member: MemberProfile | null;
  isDemoMode: boolean;
  isAuthenticated: boolean;
  loading: boolean;
  enteredBy: EnteredBy;
  memberUsername: string | null;
  setEnteredBy: (role: EnteredBy) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  signIn: (
    identifier: string,
    password: string,
    orgCode?: string
  ) => Promise<{ error: string | null; code?: string }>;
  claimMigratedAccount: (input: {
    orgCode: string;
    username: string;
    email: string;
    newPassword: string;
  }) => Promise<{ error: string | null }>;
  createOrganization: (
    orgName: string,
    username: string,
    password: string,
    email?: string
  ) => Promise<{ error: string | null }>;
  joinOrganization: (
    inviteCode: string,
    username: string,
    password: string,
    role: EnteredBy,
    email?: string
  ) => Promise<{ error: string | null }>;
  rotateInviteCode: () => Promise<{ code: string | null; error: string | null }>;
  changePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ error: string | null }>;
  canViewFinance: boolean;
  canDelete: boolean;
  updatePermissions: (input: {
    helper_can_view_finance: boolean;
    helper_can_delete: boolean;
  }) => Promise<{ error: string | null }>;
  justCreatedOrg: boolean;
  dismissOrgWelcome: () => void;
  enterDemoMode: (withSampleData?: boolean) => void;
  signOut: () => Promise<void>;
}

const ROLE_KEY = 'weave_entered_by';
const THEME_KEY = 'weave_theme';
const DEMO_KEY = 'weave_demo_auth';
export const DEMO_SAMPLE_KEY = 'weave_demo_sample_v1';
export const ORG_CODE_KEY = 'weave_last_org_code';
const MEMBER_CACHE_KEY = 'weave_member_cache_v2';

export function isDemoUrlRequested(): boolean {
  if (isBackendConfigured()) return false;
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('demo') === '1';
}

function readCachedMember(): MemberProfile | null {
  try {
    const raw = localStorage.getItem(MEMBER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MemberProfile;
    if (!parsed?.unit_id || !parsed?.username) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedMember(profile: MemberProfile | null): void {
  try {
    if (!profile) {
      localStorage.removeItem(MEMBER_CACHE_KEY);
      return;
    }
    localStorage.setItem(MEMBER_CACHE_KEY, JSON.stringify(profile));
    if (profile.invite_code) {
      localStorage.setItem(ORG_CODE_KEY, profile.invite_code.toUpperCase());
    }
  } catch {
    // Ignore storage errors
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [member, setMember] = useState<MemberProfile | null>(() =>
    isBackendConfigured() ? readCachedMember() : null
  );
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    if (isBackendConfigured()) {
      try {
        localStorage.removeItem(DEMO_KEY);
        localStorage.removeItem(DEMO_SAMPLE_KEY);
      } catch {
        // Ignore storage errors
      }
      return false;
    }
    if (isDemoUrlRequested()) {
      try {
        localStorage.setItem(DEMO_KEY, 'true');
        localStorage.setItem(DEMO_SAMPLE_KEY, 'true');
      } catch {
        // Ignore storage errors
      }
      return true;
    }
    try {
      return localStorage.getItem(DEMO_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [loading, setLoading] = useState<boolean>(() => {
    if (!isBackendConfigured() || isDemoUrlRequested()) return false;
    // If cached member exists, open immediately without waiting for network
    return readCachedMember() === null;
  });
  const [justCreatedOrg, setJustCreatedOrg] = useState(false);
  const [enteredBy, setEnteredByState] = useState<EnteredBy>(() => {
    const cached = isBackendConfigured() ? readCachedMember() : null;
    if (cached) return cached.role;
    try {
      return localStorage.getItem(ROLE_KEY) === 'Helper' ? 'Helper' : 'Owner';
    } catch {
      return 'Owner';
    }
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    if (!isBackendConfigured() || isDemoUrlRequested()) {
      if (isDemoUrlRequested() && typeof window !== 'undefined') {
        window.history.replaceState(null, '', window.location.pathname);
      }
      setLoading(false);
      return;
    }

    let mounted = true;
    const failsafe = globalThis.setTimeout(() => {
      if (mounted) setLoading(false);
    }, 4500);

    apiGetSession()
      .then((res) => {
        if (!mounted) return;
        if (res.status === 200) {
          const next = res.data?.member
            ? {
                user_id: res.data.member.user_id,
                unit_id: res.data.member.unit_id,
                org_name: res.data.member.org_name,
                invite_code: res.data.member.invite_code,
                username: res.data.member.username,
                role: (res.data.member.role === 'Helper' ? 'Helper' : 'Owner') as EnteredBy,
                email: res.data.member.email ?? '',
              }
            : null;
          setMember(next);
          writeCachedMember(next);
          if (next) {
            setEnteredByState(next.role);
          }
        }
      })
      .finally(() => {
        globalThis.clearTimeout(failsafe);
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
      globalThis.clearTimeout(failsafe);
    };
  }, []);

  const setEnteredBy = useCallback((role: EnteredBy) => {
    setEnteredByState(role);
    try {
      localStorage.setItem(ROLE_KEY, role);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const applyMember = useCallback((raw: NonNullable<Awaited<ReturnType<typeof apiSignIn>>['data']>['member']) => {
    const profile: MemberProfile = {
      user_id: raw.user_id,
      unit_id: raw.unit_id,
      org_name: raw.org_name,
      invite_code: raw.invite_code,
      username: raw.username,
      role: raw.role === 'Helper' ? 'Helper' : 'Owner',
      email: raw.email ?? '',
      helper_can_view_finance: Boolean(raw.helper_can_view_finance),
      helper_can_delete: Boolean(raw.helper_can_delete),
    };
    setMember(profile);
    writeCachedMember(profile);
    setEnteredByState(profile.role);
  }, []);

  const signIn = useCallback(
    async (identifier: string, password: string, orgCode?: string) => {
      if (!isBackendConfigured()) return { error: 'Backend not configured' };
      const res = await apiSignIn({ identifier, password, orgCode });
      if (res.error || !res.data?.member) {
        return { error: res.error ?? 'Could not sign in', code: res.code };
      }
      applyMember(res.data.member);
      return { error: null };
    },
    [applyMember]
  );

  const claimMigratedAccount = useCallback(
    async (input: { orgCode: string; username: string; email: string; newPassword: string }) => {
      if (!isBackendConfigured()) return { error: 'Backend not configured' };
      const res = await apiClaimMigratedAccount(input);
      if (res.error || !res.data?.member) {
        return { error: res.error ?? 'Could not set password' };
      }
      applyMember(res.data.member);
      return { error: null };
    },
    [applyMember]
  );

  const createOrganization = useCallback(
    async (orgName: string, username: string, password: string, email?: string) => {
      if (!isBackendConfigured()) return { error: 'Backend not configured' };
      const res = await apiCreateOrg({ orgName, username, password, email });
      if (res.error || !res.data?.member) {
        return { error: res.error ?? 'Could not create organization' };
      }
      applyMember(res.data.member);
      setJustCreatedOrg(true);
      return { error: null };
    },
    [applyMember]
  );

  const joinOrganization = useCallback(
    async (
      inviteCode: string,
      username: string,
      password: string,
      role: EnteredBy,
      email?: string
    ) => {
      if (!isBackendConfigured()) return { error: 'Backend not configured' };
      const res = await apiJoinOrg({ inviteCode, username, password, role, email });
      if (res.error || !res.data?.member) {
        return { error: res.error ?? 'Could not join organization' };
      }
      applyMember(res.data.member);
      return { error: null };
    },
    [applyMember]
  );

  const rotateInviteCode = useCallback(async () => {
    if (!isBackendConfigured()) return { code: null, error: 'Backend not configured' };
    const res = await apiRotateInviteCode();
    if (res.error || !res.data?.invite_code) {
      return { code: null, error: res.error ?? 'Could not rotate code' };
    }
    const newCode = res.data.invite_code.toUpperCase();
    setMember((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, invite_code: newCode };
      writeCachedMember(updated);
      return updated;
    });
    return { code: newCode, error: null };
  }, []);

  const enterDemoMode = useCallback((withSampleData = false) => {
    if (isBackendConfigured()) return;
    setIsDemoMode(true);
    try {
      localStorage.setItem(DEMO_KEY, 'true');
      if (withSampleData) {
        localStorage.setItem(DEMO_SAMPLE_KEY, 'true');
      } else {
        localStorage.removeItem(DEMO_SAMPLE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const dismissOrgWelcome = useCallback(() => {
    setJustCreatedOrg(false);
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    if (!isBackendConfigured()) return { error: 'Backend not configured' };
    const res = await apiChangePassword(currentPassword, newPassword);
    if (res.error) return { error: res.error };
    return { error: null };
  }, []);

  const updatePermissions = useCallback(
    async (input: { helper_can_view_finance: boolean; helper_can_delete: boolean }) => {
      if (!isBackendConfigured()) return { error: 'Backend not configured' };
      const res = await apiUpdatePermissions(input);
      if (res.error || !res.data) {
        return { error: res.error ?? 'Could not update permissions' };
      }
      setMember((prev) => {
        if (!prev) return prev;
        const updated = {
          ...prev,
          helper_can_view_finance: res.data!.helper_can_view_finance,
          helper_can_delete: res.data!.helper_can_delete,
        };
        writeCachedMember(updated);
        return updated;
      });
      return { error: null };
    },
    []
  );

  const signOut = useCallback(async () => {
    setJustCreatedOrg(false);
    setIsDemoMode(false);
    setMember(null);
    writeCachedMember(null);
    try {
      localStorage.removeItem(DEMO_KEY);
      localStorage.removeItem(DEMO_SAMPLE_KEY);
    } catch {
      // Ignore storage errors
    }
    if (typeof window !== 'undefined' && window.location.search.includes('demo=')) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    if (isBackendConfigured()) {
      await apiSignOut();
    }
  }, []);

  const isAuthenticated = Boolean(member) || isDemoMode;
  const effectiveRole: EnteredBy = member ? member.role : enteredBy;
  const memberUsername = member ? member.username : null;
  const canViewFinance = member
    ? member.role === 'Owner' || Boolean(member.helper_can_view_finance)
    : true;
  const canDelete = member
    ? member.role === 'Owner' || Boolean(member.helper_can_delete)
    : true;

  return (
    <AuthContext.Provider
      value={{
        member,
        isDemoMode,
        isAuthenticated,
        loading,
        enteredBy: effectiveRole,
        memberUsername,
        canViewFinance,
        canDelete,
        setEnteredBy,
        theme,
        toggleTheme,
        signIn,
        claimMigratedAccount,
        createOrganization,
        joinOrganization,
        rotateInviteCode,
        changePassword,
        updatePermissions,
        justCreatedOrg,
        dismissOrgWelcome,
        enterDemoMode,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
