import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Info } from "lucide-react";
import { motion } from "framer-motion";

import { useRegister } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

const registerSchema = z.object({
  username: z
    .string()
    .min(4, "Minimal 4 karakter")
    .max(20, "Maksimal 20 karakter")
    .regex(/^[a-zA-Z0-9_]+$/, "Hanya huruf, angka, dan underscore. Tanpa spasi."),
  password: z.string().min(8, "Password minimal 8 karakter"),
  confirmPassword: z.string().min(1, "Konfirmasi password wajib diisi"),
  tiktokUrl: z
    .string()
    .url("Format URL tidak valid")
    .regex(/^https:\/\/(www\.)?tiktok\.com\/@[\w.-]+(\?.*)?$/, "Link harus berupa profile TikTok (contoh: https://www.tiktok.com/@username)"),
  characterName: z.string().min(1, "Character Name wajib diisi"),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Password tidak cocok",
  path: ["confirmPassword"],
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function Register() {
  const [, setLocation] = useLocation();
  const { refetch, user, isLoading, isAuthenticated } = useAuth();

  // Redirect already-authenticated users
  useEffect(() => {
    if (!isLoading && isAuthenticated && user) {
      setLocation(user.status === "pending" ? "/pending" : "/profile");
    }
  }, [isLoading, isAuthenticated, user, setLocation]);
  const { toast } = useToast();

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: "",
      password: "",
      confirmPassword: "",
      tiktokUrl: "",
      characterName: "",
    },
  });

  const registerMutation = useRegister({
    mutation: {
      onSuccess: async () => {
        await refetch();
        setLocation("/pending");
      },
      onError: (error: any) => {
        toast({
          variant: "destructive",
          title: "Gagal mendaftar",
          description: error?.data?.error ?? "Terjadi kesalahan. Silakan coba lagi.",
        });
      },
    },
  });

  function onSubmit(values: RegisterFormValues) {
    registerMutation.mutate({ data: values });
  }

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-4 relative overflow-hidden bg-background py-12">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-accent/5 blur-[120px] rounded-full pointer-events-none" />
      
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="w-full max-w-xl z-10"
      >
        <Card className="border-primary/10 shadow-2xl shadow-black/50 bg-card/50 backdrop-blur-xl">
          <CardHeader className="flex flex-col items-center pt-8 pb-2">
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground">Daftar Komunitas <span className="text-primary">MEP</span></h1>
          </CardHeader>
          <CardContent className="px-8 pb-8">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <FormField
                    control={form.control}
                    name="username"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Username</FormLabel>
                        <FormControl>
                          <Input placeholder="john_doe" {...field} className="bg-background/50 border-white/5" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="characterName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Character Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Keonho" {...field} className="bg-background/50 border-white/5" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 flex gap-3 text-sm text-primary-foreground/90">
                  <Info className="text-primary shrink-0 mt-0.5" size={18} />
                  <p>
                    <strong className="text-primary">Character Name</strong> adalah identitas unikmu sebagai editor. Nama yang terdengar sama (contoh: Keonho, KEONHO, K3onho) akan ditolak secara otomatis.
                  </p>
                </div>

                <FormField
                  control={form.control}
                  name="tiktokUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Link TikTok</FormLabel>
                      <FormControl>
                        <Input placeholder="https://www.tiktok.com/@username" {...field} className="bg-background/50 border-white/5" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Password</FormLabel>
                        <FormControl>
                          <Input type="password" placeholder="••••••••" {...field} className="bg-background/50 border-white/5" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="confirmPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Konfirmasi Password</FormLabel>
                        <FormControl>
                          <Input type="password" placeholder="••••••••" {...field} className="bg-background/50 border-white/5" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="pt-4">
                  <Button 
                    type="submit" 
                    size="lg"
                    className="w-full font-bold shadow-lg shadow-primary/20 hover:-translate-y-0.5 transition-transform"
                    disabled={registerMutation.isPending}
                  >
                    {registerMutation.isPending ? <Loader2 className="animate-spin mr-2" size={18} /> : null}
                    Daftar
                  </Button>
                </div>

                <p className="text-center text-sm text-muted-foreground pt-2">
                  Sudah punya akun?{" "}
                  <Link href="/login" className="text-primary hover:text-primary/80 font-medium transition-colors">
                    Masuk
                  </Link>
                </p>
              </form>
            </Form>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
