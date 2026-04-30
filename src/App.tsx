import { useState } from 'react';
import type { AppState, Novel } from './types';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import EditorPage from './pages/EditorPage';
import CharactersPage from './pages/CharactersPage';
import WorldPage from './pages/WorldPage';
import AnalyticsPage from './pages/AnalyticsPage';

export default function App() {
  const [appState, setAppState] = useState<AppState>({ page: 'home' });

  const navigate = (state: Partial<AppState>) => {
    setAppState(prev => ({ ...prev, ...state }));
  };

  const openNovel = (novel: Novel, page: AppState['page'] = 'editor') => {
    setAppState({ page, novelId: novel.id, novel });
  };

  if (appState.page === 'home') {
    return <HomePage onOpenNovel={openNovel} />;
  }

  return (
    <Layout appState={appState} navigate={navigate}>
      {appState.page === 'editor' && (
        <EditorPage
          novelId={appState.novelId!}
          novelTitle={appState.novel?.title}
          chapterId={appState.chapterId}
          onSelectChapter={(id) => navigate({ chapterId: id })}
        />
      )}
      {appState.page === 'characters' && (
        <CharactersPage novelId={appState.novelId!} />
      )}
      {appState.page === 'world' && (
        <WorldPage novelId={appState.novelId!} />
      )}
      {appState.page === 'analytics' && (
        <AnalyticsPage novelId={appState.novelId!} />
      )}
    </Layout>
  );
}
