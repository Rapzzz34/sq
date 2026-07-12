import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Loader2, LogOut, ShieldAlert } from "lucide-react";

import { useGetMe, useLogout, useLogoutAll, getGetMeQueryKey } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function Pending() {
  const [, setLocation] = useLocation();
  const { user, refetch } = useAuth();
  const { toast } = useToast();

  // Poll for status updates
  const { data: currentUserData } = useGetMe({
    query: {
      queryKey: getGetMeQueryKey(),
      refetchInterval: 30000, // Poll every 30 seconds
    }
  });

  const logoutMutation = useLogout({
    mutation: {
      onSuccess: async () => {
        await refetch();
        setLocation("/login");
      }
    }
  });

  const logoutAllMutation = useLogoutAll({
    mutation: {
      onSuccess: async () => {
        await refetch();
        setLocation("/login");
      }
    }
  });

  const prevStatus = useRef(user?.status);

  useEffect(() => {
    if (currentUserData?.status === "active" && prevStatus.current === "pending") {
      toast({
        title: "Akun Disetujui! 🎉",
        description: "Selamat datang di Komunitas MEP.",
      });
      refetch();
      setLocation("/profile");
    }
    prevStatus.current = currentUserData?.status ?? user?.status;
  }, [currentUserData?.status, setLocation, toast, refetch, user?.status]);

  if (!user) return null;

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center p-4 relative overflow-hidden bg-background">
      <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 blur-[100px] rounded-full pointer-events-none" />
      
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md z-10 text-center"
      >
        <div className="relative w-40 h-40 mx-auto mb-8">
          <div className="absolute inset-0 rounded-full border-[3px] border-primary/20 border-t-primary animate-spin" style={{ animationDuration: '3s' }} />
          <div className="w-full h-full rounded-full overflow-hidden border-4 border-background p-1">
            <div className="w-full h-full rounded-full overflow-hidden">
              <img 
                src="/images/fox-stand.jpg" 
                alt="Fox Waiting" 
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        <h1 className="text-3xl font-extrabold text-foreground mb-4">Menunggu Persetujuan</h1>
        <p className="text-muted-foreground mb-8">
          Pendaftaranmu sedang ditinjau oleh Owner. Kamu akan mendapat akses setelah disetujui.
        </p>

        <Card className="bg-card/40 border-primary/10 backdrop-blur-md mb-8 text-left">
          <CardContent className="p-6">
            <div className="space-y-4">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-1">Character Name</p>
                <p className="font-medium text-foreground">{user.characterName}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-1">Username</p>
                <p className="font-medium text-foreground">@{user.username}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-1">TikTok</p>
                <a 
                  href={user.tiktokUrl} 
                  target="_blank" 
                  rel="noreferrer"
                  className="font-medium text-primary hover:underline truncate block"
                >
                  {user.tiktokUrl}
                </a>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button 
            variant="outline" 
            onClick={() => logoutMutation.mutate()}
            disabled={logoutMutation.isPending || logoutAllMutation.isPending}
            className="border-white/10 hover:bg-white/5"
          >
            {logoutMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogOut className="mr-2 h-4 w-4" />}
            Logout
          </Button>
          <Button 
            variant="destructive"
            onClick={() => logoutAllMutation.mutate()}
            disabled={logoutMutation.isPending || logoutAllMutation.isPending}
            className="bg-destructive/20 text-destructive hover:bg-destructive/30 border-none"
          >
            {logoutAllMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldAlert className="mr-2 h-4 w-4" />}
            Logout Semua Perangkat
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
