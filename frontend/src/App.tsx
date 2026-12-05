import { LanguageProvider } from '@/context/LanguageContext';
import { RouterProvider, useRouter } from '@/router/RouterContext';
import { Navbar } from '@/components/layout/Navbar';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { HomePage } from '@/pages/HomePage';
import { ExploreMetroPage } from '@/pages/ExploreMetroPage';
import { InterchangePage } from '@/pages/InterchangePage';
import { ShuttlesPage } from '@/pages/ShuttlesPage';
import { FareShieldPage } from '@/pages/FareShieldPage';
import { AssistantPage } from '@/pages/AssistantPage';
import { AboutPage } from '@/pages/AboutPage';

function ActiveRouteView() {
  const { path } = useRouter();

  switch (path) {
    case '/explore':
      return <ExploreMetroPage />;
    case '/interchange':
      return <InterchangePage />;
    case '/shuttles':
      return <ShuttlesPage />;
    case '/fare-shield':
      return <FareShieldPage />;
    case '/assistant':
      return <AssistantPage />;
    case '/about':
      return <AboutPage />;
    case '/':
    default:
      return <HomePage />;
  }
}

export function App() {
  return (
    <LanguageProvider>
      <RouterProvider>
        <div className="flex min-h-screen flex-col bg-white text-[#252525]">
          <Navbar />
          <main className="flex-1">
            <ActiveRouteView />
          </main>
          <SiteFooter />
        </div>
      </RouterProvider>
    </LanguageProvider>
  );
}

export default App;
