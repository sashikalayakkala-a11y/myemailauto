import { useListApiKeys, useCreateApiKey, useDeleteApiKey, getListApiKeysQueryKey } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { format, parseISO } from "date-fns";
import { Key, Plus, Trash2, Copy, Check, AlertCircle } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function ApiKeys() {
  const { data: keys, isLoading } = useListApiKeys();
  const createKey = useCreateApiKey();
  const deleteKey = useDeleteApiKey();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newKeyData, setNewKeyData] = useState<{key: string, name: string} | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await createKey.mutateAsync({ data: { name: newName } });
      queryClient.invalidateQueries({ queryKey: getListApiKeysQueryKey() });
      setNewKeyData({ key: res.key, name: res.name });
      setNewName("");
      toast({ title: "API Key created successfully" });
    } catch (error: any) {
      toast({ title: "Failed to create API Key", description: error.message, variant: "destructive" });
    }
  };

  const handleCopy = () => {
    if (newKeyData) {
      navigator.clipboard.writeText(newKeyData.key);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({ title: "API Key copied to clipboard" });
    }
  };

  const closeCreateModal = () => {
    setIsCreateOpen(false);
    setTimeout(() => setNewKeyData(null), 300); // clear after animate out
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to revoke key "${name}"? This action cannot be undone and any applications using this key will immediately fail to authenticate.`)) return;
    try {
      await deleteKey.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getListApiKeysQueryKey() });
      toast({ title: "API Key revoked" });
    } catch (error: any) {
      toast({ title: "Failed to revoke key", description: error.message, variant: "destructive" });
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold font-mono tracking-tight">API Keys</h1>
            <p className="text-muted-foreground font-mono text-sm mt-1">Manage authentication for your API requests.</p>
          </div>
          
          <Dialog open={isCreateOpen} onOpenChange={(open) => {
            if (!open && newKeyData) {
              // prevent closing by clicking outside if key is shown
              return;
            }
            setIsCreateOpen(open);
          }}>
            <DialogTrigger asChild>
              <Button className="font-mono gap-2">
                <Plus className="w-4 h-4" /> Create API Key
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              {newKeyData ? (
                <>
                  <DialogHeader>
                    <DialogTitle className="font-mono flex items-center gap-2">
                      <Key className="w-5 h-5 text-primary" /> Key Created
                    </DialogTitle>
                    <DialogDescription className="font-mono text-sm">
                      Please copy this key and store it securely. You will not be able to see it again.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="py-4">
                    <div className="relative">
                      <Input 
                        readOnly 
                        value={newKeyData.key} 
                        className="font-mono pr-12 bg-muted border-primary/20 focus-visible:ring-0"
                      />
                      <Button 
                        size="icon" 
                        variant="ghost" 
                        className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                        onClick={handleCopy}
                      >
                        {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                      </Button>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button onClick={closeCreateModal} className="font-mono w-full">I have saved it</Button>
                  </DialogFooter>
                </>
              ) : (
                <>
                  <DialogHeader>
                    <DialogTitle className="font-mono">Create API Key</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleCreate} className="space-y-4 pt-4">
                    <div className="space-y-2">
                      <Label htmlFor="name" className="font-mono">Key Name</Label>
                      <Input 
                        id="name" 
                        placeholder="e.g. Production Web App" 
                        value={newName} 
                        onChange={(e) => setNewName(e.target.value)}
                        required 
                        className="font-mono"
                        autoFocus
                      />
                    </div>
                    <DialogFooter>
                      <Button type="submit" disabled={createKey.isPending} className="font-mono">
                        {createKey.isPending ? "Creating..." : "Create"}
                      </Button>
                    </DialogFooter>
                  </form>
                </>
              )}
            </DialogContent>
          </Dialog>
        </div>

        <Alert className="bg-primary/5 border-primary/20">
          <Key className="h-4 w-4 text-primary" />
          <AlertTitle className="font-mono font-bold text-primary">Secret Keys</AlertTitle>
          <AlertDescription className="font-mono text-xs mt-1 text-muted-foreground">
            Use these keys to authenticate requests to the MailSend API. Do not share or commit them to version control.
          </AlertDescription>
        </Alert>

        <div className="rounded-md border border-border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="font-mono text-xs uppercase tracking-wider">Name</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">Prefix</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">Created</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">Last Used</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i} className="border-border">
                    <TableCell><Skeleton className="h-4 w-[150px]" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-[100px]" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-[120px]" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-[120px]" /></TableCell>
                    <TableCell></TableCell>
                  </TableRow>
                ))
              ) : keys?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center font-mono text-muted-foreground">
                    No API keys created yet.
                  </TableCell>
                </TableRow>
              ) : (
                keys?.map((key) => (
                  <TableRow key={key.id} className="border-border hover:bg-accent/50 transition-colors group">
                    <TableCell className="font-mono text-sm font-medium">
                      {key.name}
                    </TableCell>
                    <TableCell>
                      <code className="bg-muted px-2 py-1 rounded text-xs font-mono text-muted-foreground">
                        {key.prefix}••••••••
                      </code>
                    </TableCell>
                    <TableCell className="font-mono text-sm text-muted-foreground">
                      {format(parseISO(key.createdAt), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell className="font-mono text-sm text-muted-foreground">
                      {key.lastUsedAt ? format(parseISO(key.lastUsedAt), "MMM d, yyyy HH:mm") : "Never"}
                    </TableCell>
                    <TableCell>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-8 w-8 opacity-0 group-hover:opacity-100 transition-all"
                        onClick={() => handleDelete(key.id, key.name)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </AppLayout>
  );
}
