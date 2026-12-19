import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { AuthProvider } from './context/AuthContext';
import { StudyProvider } from './context/StudyContext';
import { AIStudioPage } from './pages/AIStudioPage';
import { ConceptStoriesPage } from './pages/ConceptStoriesPage';
import { DashboardPage } from './pages/DashboardPage';
import { FlashcardsPage } from './pages/FlashcardsPage';
import { HomePage } from './pages/HomePage';
import { InfographicsPage } from './pages/InfographicsPage';
import { MistakeNotebookPage } from './pages/MistakeNotebookPage';
import { MockTestsPage } from './pages/MockTestsPage';
import { NotesStudySitesPage } from './pages/NotesStudySitesPage';
import { PracticePage } from './pages/PracticePage';
import { ReportsPage } from './pages/ReportsPage';
import { ResultsPage } from './pages/ResultsPage';
import { RevisionSlidesPage } from './pages/RevisionSlidesPage';
import { SettingsPage } from './pages/SettingsPage';
import { SourcesPage } from './pages/SourcesPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/sources" element={<SourcesPage />} />
        <Route path="/ai-studio" element={<AIStudioPage />} />
        <Route path="/practice" element={<PracticePage />} />
        <Route path="/mock-tests" element={<MockTestsPage />} />
        <Route path="/results" element={<ResultsPage />} />
        <Route path="/flashcards" element={<FlashcardsPage />} />
        <Route path="/revision-slides" element={<RevisionSlidesPage />} />
        <Route path="/notes" element={<NotesStudySitesPage />} />
        <Route path="/infographics" element={<InfographicsPage />} />
        <Route path="/concept-stories" element={<ConceptStoriesPage />} />
        <Route path="/mistakes" element={<MistakeNotebookPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <StudyProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </StudyProvider>
      </AuthProvider>
    </MotionConfig>
  );
}
