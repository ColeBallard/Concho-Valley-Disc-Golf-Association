import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation, Link, useSearch } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  if (isAuthenticated) {
    setLocation("/");
    return null;
  }

  const [needsPasswordSetup, setNeedsPasswordSetup] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNeedsPasswordSetup(false);
    login.mutate(
      { username, password, rememberMe },
      {
        onSuccess: () => setLocation("/"),
        onError: (err: Error) => {
          if (err.message === "PASSWORD_SETUP_REQUIRED") {
            setNeedsPasswordSetup(true);
          } else {
            toast({ title: "Login failed", description: err.message, variant: "destructive" });
          }
        },
      }
    );
  };

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-center text-xl" data-testid="text-login-title">Log In to CVDGA</CardTitle>
        </CardHeader>
        <CardContent>
          {needsPasswordSetup && (
            <div className="mb-4 rounded-md border border-yellow-300 bg-yellow-50 p-3 text-sm text-yellow-800" data-testid="alert-password-setup-required">
              <p className="font-semibold">Password setup required</p>
              <p className="mt-1">Your account was created by a family member on your behalf. Check your email for a link to set your password, or{" "}
                <Link href="/forgot-password" className="underline font-medium">request a new setup link</Link>.
              </p>
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                data-testid="input-login-username"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                data-testid="input-login-password"
              />
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="rememberMe"
                checked={rememberMe}
                onCheckedChange={(checked) => setRememberMe(checked === true)}
                data-testid="checkbox-remember-me"
              />
              <Label htmlFor="rememberMe" className="text-sm font-normal cursor-pointer">
                Remember me
              </Label>
            </div>
            <Button type="submit" className="w-full" disabled={login.isPending} data-testid="button-login-submit">
              {login.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Log In
            </Button>
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>
                Don't have an account?{" "}
                <Link href="/register" className="text-primary underline" data-testid="link-to-register">
                  Sign up
                </Link>
              </span>
              <Link href="/forgot-password" className="text-primary underline" data-testid="link-forgot-password">
                Forgot password?
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export function RegisterPage() {
  const { register, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  if (isAuthenticated) {
    setLocation("/");
    return null;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    if (password.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }
    register.mutate(
      { username, password, email },
      {
        onSuccess: () => setLocation("/"),
        onError: (err: Error) => {
          toast({ title: "Registration failed", description: err.message, variant: "destructive" });
        },
      }
    );
  };

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-center text-xl" data-testid="text-register-title">Join CVDGA</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reg-username">Username</Label>
              <Input
                id="reg-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                minLength={3}
                data-testid="input-register-username"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reg-email">Email</Label>
              <Input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                data-testid="input-register-email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reg-password">Password</Label>
              <Input
                id="reg-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                data-testid="input-register-password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reg-confirm">Confirm Password</Label>
              <Input
                id="reg-confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                data-testid="input-register-confirm"
              />
            </div>
            <Button type="submit" className="w-full" disabled={register.isPending} data-testid="button-register-submit">
              {register.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Create Account
            </Button>
            <p className="text-sm text-center text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login" className="text-primary underline" data-testid="link-to-login">
                Log in
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  if (isAuthenticated) {
    setLocation("/");
    return null;
  }

  const mutation = useMutation({
    mutationFn: (data: { usernameOrEmail: string }) =>
      apiRequest("POST", "/api/auth/forgot-password", data),
    onSuccess: () => setSubmitted(true),
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameOrEmail.trim()) return;
    mutation.mutate({ usernameOrEmail: usernameOrEmail.trim() });
  };

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-center text-xl" data-testid="text-forgot-password-title">Forgot Password</CardTitle>
        </CardHeader>
        <CardContent>
          {submitted ? (
            <div className="text-center space-y-4">
              <p className="text-sm text-muted-foreground">
                If that account exists and has an email on file, a password reset link has been sent. Check your inbox and follow the link to reset your password.
              </p>
              <p className="text-sm text-muted-foreground">
                The link will expire in <strong>1 hour</strong>.
              </p>
              <Button variant="outline" className="w-full" onClick={() => setLocation("/login")} data-testid="button-back-to-login">
                Back to Log In
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Enter your username or email address and we'll send you a link to reset your password.
              </p>
              <div className="space-y-2">
                <Label htmlFor="usernameOrEmail">Username or Email</Label>
                <Input
                  id="usernameOrEmail"
                  value={usernameOrEmail}
                  onChange={(e) => setUsernameOrEmail(e.target.value)}
                  required
                  autoComplete="username email"
                  data-testid="input-forgot-password-identifier"
                />
              </div>
              <Button type="submit" className="w-full" disabled={mutation.isPending} data-testid="button-forgot-password-submit">
                {mutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Send Reset Link
              </Button>
              <p className="text-sm text-center text-muted-foreground">
                Remember your password?{" "}
                <Link href="/login" className="text-primary underline" data-testid="link-back-to-login">
                  Log in
                </Link>
              </p>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function ResetPasswordPage() {
  const { isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const search = useSearch();
  const token = new URLSearchParams(search).get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [done, setDone] = useState(false);

  if (isAuthenticated) {
    setLocation("/");
    return null;
  }

  const mutation = useMutation({
    mutationFn: (data: { token: string; password: string }) =>
      apiRequest("POST", "/api/auth/reset-password", data),
    onSuccess: () => setDone(true),
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    if (password.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }
    mutation.mutate({ token, password });
  };

  if (!token) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-center text-xl">Invalid Link</CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <p className="text-sm text-muted-foreground">This reset link is invalid or missing. Please request a new one.</p>
            <Button variant="outline" className="w-full" onClick={() => setLocation("/forgot-password")} data-testid="button-request-new-link">
              Request New Link
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-center text-xl" data-testid="text-reset-password-title">Reset Password</CardTitle>
        </CardHeader>
        <CardContent>
          {done ? (
            <div className="text-center space-y-4">
              <p className="text-sm text-muted-foreground">Your password has been updated successfully!</p>
              <Button className="w-full" onClick={() => setLocation("/login")} data-testid="button-go-to-login">
                Log In
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-password">New Password</Label>
                <Input
                  id="new-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  data-testid="input-reset-password-new"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-new-password">Confirm New Password</Label>
                <Input
                  id="confirm-new-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  data-testid="input-reset-password-confirm"
                />
              </div>
              <Button type="submit" className="w-full" disabled={mutation.isPending} data-testid="button-reset-password-submit">
                {mutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Set New Password
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
