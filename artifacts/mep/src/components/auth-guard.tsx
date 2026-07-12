import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/auth-context";

// Wraps a component and handles auth redirection
export function AuthGuard({ 
  component: Component, 
  requireAuth = true, 
  requireActive = true,
  requireGuest = false 
}: { 
  component: React.ComponentType; 
  requireAuth?: boolean;
  requireActive?: boolean;
  requireGuest?: boolean;
}) {
  const { user, isLoading, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (isLoading) return;

    if (requireGuest && isAuthenticated) {
      if (user?.status === "pending") {
        setLocation("/pending");
      } else {
        setLocation("/profile");
      }
      return;
    }

    if (requireAuth && !isAuthenticated) {
      setLocation("/login");
      return;
    }

    if (requireAuth && isAuthenticated) {
      if (requireActive && user?.status === "pending") {
        setLocation("/pending");
      } else if (!requireActive && user?.status === "active") {
        setLocation("/profile");
      }
    }
  }, [isLoading, isAuthenticated, user, requireAuth, requireActive, requireGuest, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-background">
        <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  // Prevent flash of protected content while redirecting
  if (requireAuth && !isAuthenticated) return null;
  if (requireGuest && isAuthenticated) return null;
  if (requireAuth && isAuthenticated && requireActive && user?.status === "pending") return null;
  if (requireAuth && isAuthenticated && !requireActive && user?.status === "active") return null;

  return <Component />;
}
