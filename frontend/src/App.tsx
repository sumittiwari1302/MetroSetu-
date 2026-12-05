import { LanguageProvider } from '@/context/LanguageContext';
import { Dashboard } from '@/pages/Dashboard';

export function App() {
  return (
    <LanguageProvider>
      <Dashboard />
    </LanguageProvider>
  );
}

export default App;
