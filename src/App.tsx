import { useState, useCallback } from 'react';
import { I18nProvider, useI18n } from './i18n';
import { AuthProvider, isDemoUrlRequested, useAuth } from './context/AuthContext';
import { WeaveStoreProvider } from './store/WeaveStore';
import { OpeningAnimation } from './components/OpeningAnimation';
import { LoginScreen } from './components/LoginScreen';
import { AppShell, type NavTab } from './components/AppShell';
import { HomeScreen } from './components/HomeScreen';
import { OwedScreen, type OwedEntryMode } from './components/OwedScreen';
import { DailyCountScreen } from './components/DailyCountScreen';
import { ExpensesScreen } from './components/ExpensesScreen';
import { WagesScreen } from './components/WagesScreen';
import { WeaversScreen } from './components/WeaversScreen';
import { ToBuyScreen } from './components/ToBuyScreen';
import { DashboardsScreen } from './components/DashboardsScreen';
import { ProfitScreen } from './components/ProfitScreen';
import { LoomsScreen } from './components/LoomsScreen';
import { ActivityLogScreen } from './components/ActivityLogScreen';
import { LegalPages, type LegalPageKind } from './components/LegalPages';

function getLegalPageKind(): LegalPageKind | null {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  if (path === '/privacy' || path === '/privacy-policy') return 'privacy';
  if (path === '/delete-account' || path === '/account-deletion') return 'delete-account';
  return null;
}

function WeaveRouter() {
  const { isAuthenticated, loading, canViewFinance } = useAuth();
  const { t } = useI18n();
  const [showSplash, setShowSplash] = useState(() => !isDemoUrlRequested());
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [owedMode, setOwedMode] = useState<OwedEntryMode>('given');

  const handleSplashDone = useCallback(() => {
    setShowSplash(false);
  }, []);

  const handleNavigate = useCallback((tab: NavTab, mode?: OwedEntryMode) => {
    if (mode) setOwedMode(mode);
    setActiveTab(tab);
  }, []);

  if (showSplash) {
    return <OpeningAnimation onComplete={handleSplashDone} />;
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--weave-bg)] text-lg font-semibold text-[var(--weave-text)]">
        {t.app.loading}
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  const renderContent = () => {
    if (activeTab === 'home') {
      return <HomeScreen onNavigate={handleNavigate} />;
    }
    if (activeTab === 'owed') {
      return <OwedScreen initialMode={owedMode} />;
    }
    if (activeTab === 'daily') {
      return <DailyCountScreen />;
    }
    if (activeTab === 'spend') {
      return <ExpensesScreen onOpenWeavers={() => handleNavigate('weavers')} />;
    }
    if (activeTab === 'weavers') {
      return <WeaversScreen />;
    }
    if (activeTab === 'wages') {
      return <WagesScreen />;
    }
    if (activeTab === 'toBuy') {
      return <ToBuyScreen />;
    }
    if (activeTab === 'dashboards') {
      return canViewFinance ? (
        <DashboardsScreen key="dash-overview" initialTab="overview" />
      ) : (
        <HomeScreen onNavigate={handleNavigate} />
      );
    }
    if (activeTab === 'loans') {
      return canViewFinance ? (
        <DashboardsScreen key="dash-loans" initialTab="loans" />
      ) : (
        <HomeScreen onNavigate={handleNavigate} />
      );
    }
    if (activeTab === 'profit') {
      return canViewFinance ? <ProfitScreen /> : <HomeScreen onNavigate={handleNavigate} />;
    }
    if (activeTab === 'looms') {
      return <LoomsScreen />;
    }
    return <ActivityLogScreen />;
  };

  return (
    <WeaveStoreProvider>
      <AppShell activeTab={activeTab} onSelectTab={(tab) => handleNavigate(tab)}>
        {renderContent()}
      </AppShell>
    </WeaveStoreProvider>
  );
}

export function App() {
  const legalKind = getLegalPageKind();
  if (legalKind) {
    return (
      <I18nProvider>
        <LegalPages kind={legalKind} />
      </I18nProvider>
    );
  }
  return (
    <I18nProvider>
      <AuthProvider>
        <WeaveRouter />
      </AuthProvider>
    </I18nProvider>
  );
}

export default App;
