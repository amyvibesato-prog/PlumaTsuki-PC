import React from 'react';
import { BackupManagerModal } from './components/backup/BackupManagerModal';
import { ActivityHistoryModal } from './components/history/ActivityHistoryModal';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ImportLibraryModal } from './components/library/ImportLibraryModal';
import { OnboardingGuideModal } from './components/onboarding/OnboardingGuideModal';
import { ConfirmModal } from './components/ui/ConfirmModal';
import { CustomBackgroundLayer } from './components/ui/CustomBackgroundLayer';
import { ToastContainer } from './components/ui/ToastContainer';
import { AppProvider, useApp } from './context/AppContext';
import { useI18n } from './i18n';
import { ActiveNowView } from './views/ActiveNowView';
import { CalendarView } from './views/CalendarView';
import { CharactersView } from './views/CharactersView';
import { CollectionsView } from './views/CollectionsView';
import { CustomizationView } from './views/CustomizationView';
import { GenresView } from './views/GenresView';
import { ItemDetailView } from './views/ItemDetailView';
import { LibraryView } from './views/LibraryView';
import { LocationsView } from './views/LocationsView';
import { PersonalNotesView } from './views/PersonalNotesView';
import { PlayOrderView } from './views/PlayOrderView';
import { ProfileView } from './views/ProfileView';
import { RelationMapView } from './views/RelationMapView';
import { SettingsView } from './views/SettingsView';
import { TagManagerView } from './views/TagManagerView';

const AppShell: React.FC = () => {
  const {
    db,
    settings,
    isLoading,
    activeRoute,
    selectedItemId,
    isActivityHistoryOpen,
    activityHistoryInitialPeriod,
    closeActivityHistory,
    isBackupModalOpen,
    closeBackupModal,
    isOnboardingModalOpen,
    closeOnboardingModal,
    isImportModalOpen,
    importModalInitialProvider,
    closeImportModal,
  } = useApp();
  const { t } = useI18n();

  if (isLoading) {
    return (
      <div
        className="flex h-screen w-screen items-center justify-center"
        style={{ backgroundColor: 'var(--pt-bg)', color: 'var(--pt-text)' }}
      >
        <div className="flex flex-col items-center gap-3">
          <div
            className="h-8 w-8 animate-spin rounded-full border-2 border-t-transparent"
            style={{
              borderColor: 'var(--pt-accent)',
              borderTopColor: 'transparent',
            }}
          />
          <p
            className="font-mono-tech text-xs tracking-wider uppercase"
            style={{ color: 'var(--pt-muted)' }}
          >
            {t('common.loadingDb')}
          </p>
        </div>
      </div>
    );
  }

  const selectedItem =
    selectedItemId !== null
      ? (db.items.find((it) => it.id === selectedItemId) ?? null)
      : null;

  const renderMainContent = () => {
    if (selectedItem) {
      return <ItemDetailView itemId={selectedItem.id} />;
    }

    switch (activeRoute) {
      case 'library':
        return <LibraryView />;
      case 'active_now':
        return <ActiveNowView />;
      case 'profile':
        return <ProfileView />;
      case 'characters':
        return <CharactersView />;
      case 'locations':
        return <LocationsView />;
      case 'collections':
        return <CollectionsView />;
      case 'relation_map':
        return <RelationMapView />;
      case 'play_order':
        return <PlayOrderView />;
      case 'calendar':
        return <CalendarView />;
      case 'personal_notes':
        return <PersonalNotesView />;
      case 'genres':
        return <GenresView />;
      case 'tag_manager':
        return <TagManagerView />;
      case 'customization':
        return <CustomizationView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <LibraryView />;
    }
  };

  return (
    <div
      className="relative flex h-screen w-screen overflow-hidden"
      style={{ backgroundColor: 'var(--pt-bg)', color: 'var(--pt-text)' }}
    >
      {settings.isGlobalBgEnabled && settings.globalBgUriOrPreset ? (
        <CustomBackgroundLayer
          uriOrPreset={settings.globalBgUriOrPreset}
          dimming={settings.globalBgDimming}
          opacity={settings.globalBgOpacity}
          className="z-0"
        />
      ) : null}

      <div className="relative z-10 flex h-full w-full overflow-hidden">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <TopBar />
          <main className="min-h-0 flex-1 overflow-y-auto">
            {renderMainContent()}
          </main>
        </div>
      </div>

      <ActivityHistoryModal
        isOpen={isActivityHistoryOpen}
        initialPeriod={activityHistoryInitialPeriod}
        onClose={closeActivityHistory}
      />

      <BackupManagerModal
        isOpen={isBackupModalOpen}
        onClose={closeBackupModal}
      />

      <OnboardingGuideModal
        isOpen={isOnboardingModalOpen}
        onClose={closeOnboardingModal}
      />

      <ImportLibraryModal
        isOpen={isImportModalOpen}
        initialProvider={importModalInitialProvider}
        onClose={closeImportModal}
      />

      <ConfirmModal />
      <ToastContainer />
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

export default App;
