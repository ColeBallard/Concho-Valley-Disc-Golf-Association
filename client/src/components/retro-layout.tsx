import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Menu, X, User, LogOut, Shield } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

const allNavItems = [
  { label: "Home", path: "/" },
  { label: "News", path: "/news" },
  { label: "Club Info", path: "/club" },
  { label: "Events", path: "/league" },
  { label: "Forums", path: "/forums" },
  { label: "Marketplace", path: "/marketplace" },
  { label: "History", path: "/history" },
  { label: "Membership", path: "/membership", memberOnly: false },
];

function HitCounter() {
  const { data } = useQuery<{ count: number }>({
    queryKey: ["/api/hit-counter"],
  });

  const count = data?.count ?? 0;
  const digits = String(count).padStart(7, "0");

  return (
    <div className="flex items-center gap-2" data-testid="hit-counter">
      <span className="text-xs text-muted-foreground uppercase tracking-wider">
        Visitors:
      </span>
      <div className="flex">
        {digits.split("").map((d, i) => (
          <span
            key={i}
            className="inline-block w-5 h-7 bg-black dark:bg-gray-900 text-green-400 font-mono text-sm leading-7 text-center border border-gray-600"
          >
            {d}
          </span>
        ))}
      </div>
    </div>
  );
}

function AdSpace({ position }: { position: string }) {
  return (
    <div
      className="border-2 border-dashed border-border rounded-md p-3 text-center text-xs text-muted-foreground bg-muted/30"
      data-testid={`ad-space-${position}`}
    >
      <div className="font-bold mb-1 uppercase tracking-wider">
        Advertise Here!
      </div>
      <div>Support local disc golf</div>
      <div className="text-[10px] mt-1">Contact CVDGA for rates</div>
    </div>
  );
}

export function RetroLayout({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [location] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [, setLoc] = useLocation();

  const { data: membershipStatus } = useQuery<{ hasMembership: boolean }>({
    queryKey: ["/api/membership/status"],
  });
  const isMember = membershipStatus?.hasMembership ?? false;

  const navItems = allNavItems.filter(
    (item) => item.path !== "/membership" || !isMember
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setLoc(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b-4 border-primary bg-gradient-to-b from-primary/10 to-background">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex items-center justify-between py-3 gap-4">
            <Link href="/" data-testid="link-home-logo">
              <div className="flex items-center gap-3 cursor-pointer">
                <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm shrink-0">
                  CVDGA
                </div>
                <div>
                  <h1 className="text-lg md:text-xl font-bold leading-tight tracking-tight">
                    Concho Valley
                  </h1>
                  <div className="text-xs md:text-sm text-muted-foreground font-medium -mt-0.5">
                    Disc Golf Association
                  </div>
                </div>
              </div>
            </Link>

            <form
              onSubmit={handleSearch}
              className="hidden md:flex items-center gap-2 flex-1 max-w-sm"
            >
              <div className="relative w-full">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Search the site..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                  data-testid="input-search"
                />
              </div>
            </form>

            <div className="hidden md:flex items-center gap-2">
              {isAuthenticated ? (
                <>
                  <Link href="/profile">
                    <Button
                      variant="ghost"
                      size="sm"
                      data-testid="link-profile"
                    >
                      <User className="w-4 h-4 mr-1" />
                      {user?.displayName || user?.username}
                    </Button>
                  </Link>
                  {isAdmin && (
                    <Link href="/admin">
                      <Button
                        variant="ghost"
                        size="sm"
                        data-testid="link-admin"
                      >
                        <Shield className="w-4 h-4 mr-1" />
                        Admin
                      </Button>
                    </Link>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => logout.mutate()}
                    data-testid="button-logout"
                  >
                    <LogOut className="w-4 h-4 mr-1" />
                    Logout
                  </Button>
                </>
              ) : (
                <>
                  <Link href="/login">
                    <Button variant="ghost" size="sm" data-testid="link-login">
                      Log In
                    </Button>
                  </Link>
                  <Link href="/register">
                    <Button size="sm" data-testid="link-register">
                      Sign Up
                    </Button>
                  </Link>
                </>
              )}
            </div>

            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              data-testid="button-mobile-menu"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </Button>
          </div>
        </div>

        <nav className="bg-primary text-primary-foreground">
          <div className="max-w-6xl mx-auto px-4">
            <div className="hidden md:flex items-center gap-0.5">
              {navItems.map((item) => {
                const isActive =
                  location === item.path ||
                  (item.path !== "/" && location.startsWith(item.path));
                return (
                  <Link key={item.path} href={item.path}>
                    <div
                      className={`px-4 py-2.5 text-sm font-medium cursor-pointer transition-colors ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "text-white/85 hover:bg-white/10 hover:text-white"
                      }`}
                      data-testid={`nav-${item.label.toLowerCase().replace(/\s/g, "-")}`}
                    >
                      {item.label}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </nav>

        {mobileMenuOpen && (
          <div className="md:hidden bg-card border-t border-border">
            <div className="px-4 py-3">
              <form
                onSubmit={handleSearch}
                className="flex items-center gap-2 mb-3"
              >
                <div className="relative w-full">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                    data-testid="input-search-mobile"
                  />
                </div>
              </form>
              {navItems.map((item) => (
                <Link key={item.path} href={item.path}>
                  <div
                    className="px-3 py-2 text-sm font-medium cursor-pointer rounded-md hover:bg-muted"
                    onClick={() => setMobileMenuOpen(false)}
                    data-testid={`nav-mobile-${item.label.toLowerCase()}`}
                  >
                    {item.label}
                  </div>
                </Link>
              ))}
              <div className="border-t border-border mt-2 pt-2">
                {isAuthenticated ? (
                  <>
                    <Link href="/profile">
                      <div
                        className="px-3 py-2 text-sm cursor-pointer"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        Profile
                      </div>
                    </Link>
                    {isAdmin && (
                      <Link href="/admin">
                        <div
                          className="px-3 py-2 text-sm cursor-pointer"
                          onClick={() => setMobileMenuOpen(false)}
                        >
                          Admin Panel
                        </div>
                      </Link>
                    )}
                    <div
                      className="px-3 py-2 text-sm cursor-pointer text-destructive"
                      onClick={() => {
                        logout.mutate();
                        setMobileMenuOpen(false);
                      }}
                    >
                      Logout
                    </div>
                  </>
                ) : (
                  <>
                    <Link href="/login">
                      <div
                        className="px-3 py-2 text-sm cursor-pointer"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        Log In
                      </div>
                    </Link>
                    <Link href="/register">
                      <div
                        className="px-3 py-2 text-sm cursor-pointer"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        Sign Up
                      </div>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <div className="flex-1 max-w-6xl mx-auto px-4 py-6 w-full">
        <div className="flex gap-6">
          <main className="flex-1 min-w-0">{children}</main>
          <aside className="hidden lg:block w-48 shrink-0 space-y-4">
            <AdSpace position="sidebar-1" />
            <AdSpace position="sidebar-2" />
          </aside>
        </div>
      </div>

      <footer className="border-t-4 border-primary bg-gradient-to-t from-primary/5 to-background">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <HitCounter />
            <div className="text-xs text-muted-foreground text-center md:text-right">
              Est. 1999
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-border text-center">
            <AdSpace position="footer" />
          </div>
        </div>
      </footer>
    </div>
  );
}
