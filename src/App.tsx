import { Routes, Route } from 'react-router-dom';
import { Container, Theme } from './settings/types';
import { SongRankingSystem } from './components/generated/SongRankingSystem';
import { AlbumRankingSystem } from './components/generated/AlbumRankingSystem';
import { RankKanyeHome } from './components/generated/RankKanyeHome';

let theme: Theme = 'dark';
// only use 'centered' container for standalone components, never for full page apps or websites.
let container: Container = 'none';

function App() {
  function setTheme(theme: Theme) {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }

  setTheme(theme);

  const routes = (
    <Routes>
      <Route path="/" element={<RankKanyeHome />} />
      <Route path="/rank/songs" element={<SongRankingSystem />} />
      <Route path="/rank/albums" element={<AlbumRankingSystem />} />
    </Routes>
  );

  if (container === 'centered') {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center">
        {routes}
      </div>
    );
  } else {
    return routes;
  }
}

export default App;
