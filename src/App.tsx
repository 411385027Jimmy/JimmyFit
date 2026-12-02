import { useState } from 'react';
import { Layout, type NavTab } from './components/Layout';
import { AnalyzerPage } from './features/analyzer/AnalyzerPage';
import { HistoryPage } from './features/history/HistoryPage';
import { PlannerPage } from './features/planner/PlannerPage';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('planner');

  return (
    <Layout activeTab={activeTab} onTabChange={setActiveTab}>
      {activeTab === 'planner' && <PlannerPage />}
      {activeTab === 'analyzer' && <AnalyzerPage />}
      {activeTab === 'history' && <HistoryPage />}
    </Layout>
  );
}

export default App;
