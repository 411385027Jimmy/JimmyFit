import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { Layout, type NavTab } from './components/Layout';
import { EXERCISES } from './data/exercises';
import { AnalyzerPage } from './features/analyzer/AnalyzerPage';
import { HistoryPage } from './features/history/HistoryPage';
import { PlannerPage } from './features/planner/PlannerPage';
import type { MovementArchetype } from './types/fitness';

interface AnalyzerTarget {
  exerciseId: string;
  archetype?: MovementArchetype;
  requestKey: number;
}

function readInitialNavigation(): {
  tab: NavTab;
  target: AnalyzerTarget | null;
} {
  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);
  const exerciseId = params.get('exerciseId');

  if (path.startsWith('/analyzer') || exerciseId) {
    if (exerciseId) {
      const matched = EXERCISES.find((ex) => ex.id === exerciseId);
      return {
        tab: 'analyzer',
        target: {
          exerciseId,
          archetype: matched?.archetype,
          requestKey: Date.now(),
        },
      };
    }
    return { tab: 'analyzer', target: null };
  }

  if (path.startsWith('/history')) {
    return { tab: 'history', target: null };
  }

  return { tab: 'planner', target: null };
}

export function App() {
  const initialNav = readInitialNavigation();
  const [activeTab, setActiveTab] = useState<NavTab>(initialNav.tab);
  const [analyzerTarget, setAnalyzerTarget] = useState<AnalyzerTarget | null>(
    initialNav.target,
  );

  const handleAnalyzeExercise = useCallback(
    (exerciseId: string, archetype?: MovementArchetype) => {
      const matched = EXERCISES.find((ex) => ex.id === exerciseId);
      setAnalyzerTarget({
        exerciseId,
        archetype: archetype ?? matched?.archetype,
        requestKey: Date.now(),
      });
      setActiveTab('analyzer');
    },
    [],
  );

  useEffect(() => {
    const onNavigateAnalyzer = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          exerciseId?: string;
          archetype?: MovementArchetype;
        }>
      ).detail;
      if (detail?.exerciseId) {
        handleAnalyzeExercise(detail.exerciseId, detail.archetype);
      }
    };

    window.addEventListener('ironflow:navigate-analyzer', onNavigateAnalyzer);
    return () => {
      window.removeEventListener(
        'ironflow:navigate-analyzer',
        onNavigateAnalyzer,
      );
    };
  }, [handleAnalyzeExercise]);

  const handleTabChange = (tab: NavTab) => {
    setActiveTab(tab);
    const nextPath =
      tab === 'planner' ? '/' : tab === 'analyzer' ? '/analyzer' : '/history';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ tab }, '', nextPath);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <Layout activeTab={activeTab} onTabChange={handleTabChange}>
        {activeTab === 'planner' && (
          <PlannerPage onAnalyzeExercise={handleAnalyzeExercise} />
        )}
        {activeTab === 'analyzer' && (
          <AnalyzerPage
            initialExerciseId={analyzerTarget?.exerciseId}
            initialArchetype={analyzerTarget?.archetype}
            selectionRequestKey={analyzerTarget?.requestKey}
            onViewHistory={() => handleTabChange('history')}
          />
        )}
        {activeTab === 'history' && (
          <HistoryPage
            onAnalyzeExercise={handleAnalyzeExercise}
            onNavigateTab={handleTabChange}
          />
        )}
      </Layout>
    </MotionConfig>
  );
}

export default App;
