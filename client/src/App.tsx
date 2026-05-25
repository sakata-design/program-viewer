import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import Home from "./pages/Home";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import { DashboardModalProvider } from "./contexts/DashboardModalContext";
import DashboardModal from "./components/dashboard/DashboardModal";

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/admin/dashboard"} component={AdminDashboardPage} />
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

// NOTE: Dark mode is managed directly by Home.tsx via document.documentElement.classList
// and localStorage key 'curriculum_app_theme' (migrated from curriculum-management-app).

function App() {
  return (
    <ErrorBoundary>
      <TooltipProvider>
        <DashboardModalProvider>
          <Toaster />
          <Router />
          <DashboardModal />
        </DashboardModalProvider>
      </TooltipProvider>
    </ErrorBoundary>
  );
}

export default App;
