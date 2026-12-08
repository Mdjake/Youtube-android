import { AppProvider, useApp } from './context/AppContext';
import { AuthGate } from './components/AuthGate';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MiniPlayer } from './components/MiniPlayer';
import { DownloadFab } from './components/DownloadFab';
import { HomePage } from './pages/HomePage';
import { SearchPage } from './pages/SearchPage';
import { WatchPage } from './pages/WatchPage';
import { ChannelPage } from './pages/ChannelPage';
import { PlaylistPage } from './pages/PlaylistPage';
import { LibraryPage, SubscriptionsPage } from './pages/LibraryPage';

function DevTubeShell() {
  const { route, toasts } = useApp();

  const renderPage = () => {
    switch (route.page) {
      case 'home':
        return <HomePage mode="home" />;
      case 'trending':
        return <HomePage mode="trending" />;
      case 'search':
        return <SearchPage query={route.query} />;
      case 'watch':
        return (
          <WatchPage
            videoId={route.videoId}
            playlistId={route.playlistId}
            startAt={route.startAt}
          />
        );
      case 'channel':
        return <ChannelPage channelId={route.channelId} titleHint={route.titleHint} />;
      case 'playlist':
        return <PlaylistPage playlistId={route.playlistId} />;
      case 'subscriptions':
        return <SubscriptionsPage />;
      case 'library':
        return <LibraryPage tab={route.tab} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#0f0f0f] text-neutral-900 dark:text-[#f1f1f1]">
      <Header />

      <div className="flex flex-1 min-w-0">
        <Sidebar />
        <main className="flex-1 min-w-0">{renderPage()}</main>
      </div>

      <MiniPlayer />
      <DownloadFab />
      <MobileBottomNav />


      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-20 md:bottom-6 left-4 z-50 flex flex-col gap-2 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="px-4 py-2.5 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs sm:text-sm font-medium shadow-xl"
            >
              {t.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthGate>
      <AppProvider>
        <DevTubeShell />
      </AppProvider>
    </AuthGate>
  );
}
