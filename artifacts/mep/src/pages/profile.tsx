import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { LogOut, ShieldAlert, User, Link as LinkIcon, Calendar, Shield } from "lucide-react";

import { useLogout, useLogoutAll } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/auth-context";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const ROLE_COLORS: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-500 border-amber-500/20",
  member: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
  moderator: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  admin: "bg-orange-500/10 text-orange-500 border-orange-500/20",
  owner: "bg-gradient-to-r from-amber-200 to-yellow-500 text-black border-yellow-500/50 shadow-[0_0_15px_rgba(234,179,8,0.3)]",
};

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
  pending: "bg-amber-500/10 text-amber-500 border-amber-500/20",
};

export default function Profile() {
  const [, setLocation] = useLocation();
  const { user, refetch } = useAuth();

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

  if (!user) return null;

  const formatDate = (dateStr: string) => {
    try {
      return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(new Date(dateStr));
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background relative">
      {/* Header Banner */}
      <div className="h-48 w-full bg-card border-b border-white/5 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-primary/20 via-background to-background" />
      </div>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 -mt-24 relative z-10 pb-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="flex flex-col md:flex-row gap-6 md:items-end mb-8">
            <div className="w-32 h-32 rounded-2xl overflow-hidden border-4 border-background shadow-xl shadow-black/50 bg-card">
              <img 
                src="/images/fox-stand.jpg" 
                alt="Profile Avatar" 
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex-1 pb-2">
              <div className="flex flex-wrap items-center gap-3 mb-2">
                <h1 className="text-4xl font-extrabold tracking-tight text-foreground">
                  {user.characterName}
                </h1>
                <Badge variant="outline" className={`uppercase tracking-wider font-bold px-3 py-1 ${ROLE_COLORS[user.role] || "bg-secondary text-secondary-foreground"}`}>
                  {user.role}
                </Badge>
                <Badge variant="outline" className={`capitalize px-3 py-1 ${STATUS_COLORS[user.status] || "bg-secondary text-secondary-foreground"}`}>
                  {user.status}
                </Badge>
              </div>
              <p className="text-muted-foreground text-lg">@{user.username}</p>
            </div>
            
            <div className="flex gap-3 pb-2">
              <Button 
                variant="outline" 
                onClick={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending || logoutAllMutation.isPending}
                className="border-white/10"
              >
                <LogOut className="mr-2 h-4 w-4" />
                Logout
              </Button>
            </div>
          </div>

          <Card className="bg-card/50 border-primary/10 backdrop-blur-sm shadow-xl">
            <CardContent className="p-0">
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border/50">
                <div className="p-8 flex flex-col justify-center space-y-6">
                  
                  <div>
                    <div className="flex items-center text-muted-foreground mb-2">
                      <User className="w-4 h-4 mr-2" />
                      <span className="text-sm font-semibold uppercase tracking-wider">Identitas Editor</span>
                    </div>
                    <p className="text-xl font-medium text-foreground">{user.characterName}</p>
                  </div>

                  <div>
                    <div className="flex items-center text-muted-foreground mb-2">
                      <LinkIcon className="w-4 h-4 mr-2" />
                      <span className="text-sm font-semibold uppercase tracking-wider">TikTok Profile</span>
                    </div>
                    <a 
                      href={user.tiktokUrl} 
                      target="_blank" 
                      rel="noreferrer"
                      className="text-lg font-medium text-primary hover:underline hover:text-primary/80 transition-colors break-all"
                    >
                      {user.tiktokUrl}
                    </a>
                  </div>

                </div>
                
                <div className="p-8 flex flex-col justify-center space-y-6 bg-white/[0.02]">
                  
                  <div>
                    <div className="flex items-center text-muted-foreground mb-2">
                      <Calendar className="w-4 h-4 mr-2" />
                      <span className="text-sm font-semibold uppercase tracking-wider">Tanggal Bergabung</span>
                    </div>
                    <p className="text-lg font-medium text-foreground">{formatDate(user.joinedAt)}</p>
                  </div>

                  <div>
                    <div className="flex items-center text-muted-foreground mb-2">
                      <Shield className="w-4 h-4 mr-2" />
                      <span className="text-sm font-semibold uppercase tracking-wider">Keamanan</span>
                    </div>
                    <Button 
                      variant="destructive"
                      size="sm"
                      onClick={() => logoutAllMutation.mutate()}
                      disabled={logoutMutation.isPending || logoutAllMutation.isPending}
                      className="bg-destructive/10 text-destructive hover:bg-destructive/20 border-none mt-1"
                    >
                      <ShieldAlert className="mr-2 h-4 w-4" />
                      Logout Semua Perangkat
                    </Button>
                  </div>

                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </main>
    </div>
  );
}
