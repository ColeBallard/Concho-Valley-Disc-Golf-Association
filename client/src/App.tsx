import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { RetroLayout } from "@/components/retro-layout";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import { LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage } from "@/pages/auth";
import { ForumListPage, ForumThreadPage } from "@/pages/forums";
import NewsPage from "@/pages/news";
import ClubPage from "@/pages/club";
import HistoryPage from "@/pages/history";
import { LeagueListPage, LeagueDetailPage, EventDetailPage, PlayerPage } from "@/pages/league";
import ProfilePage from "@/pages/profile";
import PublicProfilePage from "@/pages/public-profile";
import AdminPage from "@/pages/admin";
import SearchPage from "@/pages/search";
import MembershipPage from "@/pages/membership";
import AdminEnrollPage from "@/pages/admin-enroll";
import MarketplacePage from "@/pages/marketplace";

function Router() {
  return (
    <RetroLayout>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/login" component={LoginPage} />
        <Route path="/register" component={RegisterPage} />
        <Route path="/forgot-password" component={ForgotPasswordPage} />
        <Route path="/reset-password" component={ResetPasswordPage} />
        <Route path="/forums" component={ForumListPage} />
        <Route path="/forums/:id" component={ForumThreadPage} />
        <Route path="/news" component={NewsPage} />
        <Route path="/club" component={ClubPage} />
        <Route path="/history" component={HistoryPage} />
        <Route path="/league" component={LeagueListPage} />
        <Route path="/league/:id" component={LeagueDetailPage} />
        <Route path="/league/:id/event/:eventId" component={EventDetailPage} />
        <Route path="/league/:id/player/:playerId" component={PlayerPage} />
        <Route path="/profile" component={ProfilePage} />
        <Route path="/user/:id" component={PublicProfilePage} />
        <Route path="/admin" component={AdminPage} />
        <Route path="/search" component={SearchPage} />
        <Route path="/marketplace" component={MarketplacePage} />
        <Route path="/shop/*?">
          <Redirect to="/marketplace" replace />
        </Route>
        <Route path="/membership" component={MembershipPage} />
        <Route path="/admin/enroll" component={AdminEnrollPage} />
        <Route component={NotFound} />
      </Switch>
    </RetroLayout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
