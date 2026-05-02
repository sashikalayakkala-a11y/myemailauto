import { useGetSmtpConfig, useUpsertSmtpConfig, useTestSmtpConfig, getGetSmtpConfigQueryKey } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import { Server, Activity, ShieldCheck, Mail } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";

const smtpSchema = z.object({
  host: z.string().min(1, "Host is required"),
  port: z.coerce.number().min(1).max(65535),
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"), // API expects password for upsert
  fromName: z.string().min(1, "From Name is required"),
  fromEmail: z.string().email("Invalid email address"),
  secure: z.boolean(),
});

type SmtpFormValues = z.infer<typeof smtpSchema>;

export function Smtp() {
  const { data: config, isLoading } = useGetSmtpConfig();
  const upsertConfig = useUpsertSmtpConfig();
  const testConfig = useTestSmtpConfig();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [isTestOpen, setIsTestOpen] = useState(false);
  const [testEmail, setTestEmail] = useState("");

  const form = useForm<SmtpFormValues>({
    resolver: zodResolver(smtpSchema),
    defaultValues: {
      host: "",
      port: 587,
      username: "",
      password: "",
      fromName: "",
      fromEmail: "",
      secure: true,
    },
  });

  useEffect(() => {
    if (config) {
      form.reset({
        host: config.host || "",
        port: config.port || 587,
        username: config.username || "",
        password: "", // Never return password from API
        fromName: config.fromName || "",
        fromEmail: config.fromEmail || "",
        secure: config.secure ?? true,
      });
    }
  }, [config, form]);

  const onSubmit = async (data: SmtpFormValues) => {
    try {
      await upsertConfig.mutateAsync({ data });
      queryClient.invalidateQueries({ queryKey: getGetSmtpConfigQueryKey() });
      toast({ title: "SMTP Configuration saved" });
      form.setValue("password", ""); // Clear password field after save
    } catch (error: any) {
      toast({ title: "Failed to save configuration", description: error.message, variant: "destructive" });
    }
  };

  const handleTest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await testConfig.mutateAsync({ data: { sendTo: testEmail } });
      setIsTestOpen(false);
      if (res.success) {
        toast({ title: "Test successful", description: res.message });
      } else {
        toast({ title: "Test failed", description: res.message, variant: "destructive" });
      }
    } catch (error: any) {
      toast({ title: "Test failed", description: error.message, variant: "destructive" });
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold font-mono tracking-tight">SMTP Configuration</h1>
            <p className="text-muted-foreground font-mono text-sm mt-1">Connect your email provider (AWS SES, Mailgun, Postmark).</p>
          </div>
          
          <div className="flex items-center gap-4">
            {config?.isConfigured && (
              <div className="flex items-center gap-2 text-sm font-mono text-green-500 bg-green-500/10 px-3 py-1.5 rounded-full border border-green-500/20">
                <Activity className="w-4 h-4" /> Active
              </div>
            )}
            
            <Dialog open={isTestOpen} onOpenChange={setIsTestOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" className="font-mono gap-2" disabled={!config?.isConfigured}>
                  <Mail className="w-4 h-4" /> Send Test
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle className="font-mono">Send Test Email</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleTest} className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label htmlFor="testEmail" className="font-mono">Send to</Label>
                    <Input 
                      id="testEmail" 
                      type="email"
                      placeholder="you@example.com" 
                      value={testEmail} 
                      onChange={(e) => setTestEmail(e.target.value)}
                      required 
                      className="font-mono"
                    />
                  </div>
                  <DialogFooter>
                    <Button type="submit" disabled={testConfig.isPending} className="font-mono">
                      {testConfig.isPending ? "Sending..." : "Send Test"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <Card className="border-border shadow-sm">
          <CardHeader className="border-b border-border bg-muted/30">
            <CardTitle className="font-mono text-base flex items-center gap-2">
              <Server className="w-5 h-5 text-primary" /> Connection Settings
            </CardTitle>
            <CardDescription className="font-mono">Configure the upstream SMTP relay used to deliver all emails.</CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="host"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-mono uppercase text-xs tracking-wider text-muted-foreground">Host</FormLabel>
                        <FormControl>
                          <Input placeholder="smtp.mailgun.org" className="font-mono" {...field} />
                        </FormControl>
                        <FormMessage className="font-mono text-xs" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="port"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-mono uppercase text-xs tracking-wider text-muted-foreground">Port</FormLabel>
                        <FormControl>
                          <Input type="number" className="font-mono" {...field} />
                        </FormControl>
                        <FormMessage className="font-mono text-xs" />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="username"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-mono uppercase text-xs tracking-wider text-muted-foreground">Username</FormLabel>
                        <FormControl>
                          <Input className="font-mono" {...field} />
                        </FormControl>
                        <FormMessage className="font-mono text-xs" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-mono uppercase text-xs tracking-wider text-muted-foreground">Password</FormLabel>
                        <FormControl>
                          <Input 
                            type="password" 
                            className="font-mono" 
                            placeholder={config?.isConfigured ? "•••••••• (Enter to update)" : ""} 
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage className="font-mono text-xs" />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="pt-4 border-t border-border" />
                
                <h3 className="font-mono text-sm font-semibold mb-4">Default Sender Identity</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="fromName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-mono uppercase text-xs tracking-wider text-muted-foreground">From Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Acme Notifications" className="font-mono" {...field} />
                        </FormControl>
                        <FormMessage className="font-mono text-xs" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="fromEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-mono uppercase text-xs tracking-wider text-muted-foreground">From Email</FormLabel>
                        <FormControl>
                          <Input placeholder="noreply@acme.com" className="font-mono" {...field} />
                        </FormControl>
                        <FormMessage className="font-mono text-xs" />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="secure"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border border-border p-4 bg-muted/20">
                      <div className="space-y-0.5">
                        <FormLabel className="font-mono text-base flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-primary" /> Use TLS/SSL
                        </FormLabel>
                        <div className="font-mono text-sm text-muted-foreground">
                          Encrypt connection to SMTP server
                        </div>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <div className="flex justify-end pt-4">
                  <Button type="submit" disabled={upsertConfig.isPending || isLoading} className="font-mono min-w-[120px]">
                    {upsertConfig.isPending ? "Saving..." : "Save Config"}
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
