import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import CreatePage from './pages/Create';
import EditorPage from './pages/Editor';
import HomePage from './pages/Home';
import HostPage from './pages/Host';
import LibraryPage from './pages/Library';
import NotFoundPage from './pages/NotFound';
import PlayPage from './pages/Play';
import { ReportDetailPage, ReportsPage } from './pages/Reports';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="create" element={<CreatePage />} />
        <Route path="quizzes" element={<LibraryPage />} />
        <Route path="quizzes/:id" element={<EditorPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="reports/:id" element={<ReportDetailPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      {/* Full-screen game experiences */}
      <Route path="host/:pin" element={<HostPage />} />
      <Route path="play" element={<PlayPage />} />
      <Route path="play/:pin" element={<PlayPage />} />
    </Routes>
  );
}
