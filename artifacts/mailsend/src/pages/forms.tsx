import { useListForms, useCreateForm, useDeleteForm, getListFormsQueryKey } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { format, parseISO } from "date-fns";
import { Link } from "wouter";
import { Trash2, Plus, Copy, Check } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export function Forms() {
  const { data: forms, isLoading } = useListForms();
  const createForm = useCreateForm();
  const deleteForm = useDeleteForm();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newForwardTo, setNewForwardTo] = useState("");

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (token: string, id: string) => {
    navigator.clipboard.writeText(token);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    toast({ title: "Token copied to clipboard" });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createForm.mutateAsync({ data: { name: newName, forwardTo: newForwardTo } });
      queryClient.invalidateQueries({ queryKey: getListFormsQueryKey() });
      setIsCreateOpen(false);
      setNewName("");
      setNewForwardTo("");
      toast({ title: "Form created successfully" });
    } catch (error: any) {
      toast({ title: "Failed to create form", description: error.message, variant: "destructive" });
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete form "${name}"?`)) return;
    try {
      await deleteForm.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getListFormsQueryKey() });
      toast({ title: "Form deleted" });
    } catch (error: any) {
      toast({ title: "Failed to delete form", description: error.message, variant: "destructive" });
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold font-mono tracking-tight">Forms</h1>
            <p className="text-muted-foreground font-mono text-sm mt-1">Endpoints for collecting submissions.</p>
          </div>
          
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button className="font-mono gap-2">
                <Plus className="w-4 h-4" /> Create Form
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle className="font-mono">Create Form Endpoint</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="name" className="font-mono">Form Name</Label>
                  <Input 
                    id="name" 
                    placeholder="e.g. Contact Page" 
                    value={newName} 
                    onChange={(e) => setNewName(e.target.value)}
                    required 
                    className="font-mono"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="forwardTo" className="font-mono">Forward submissions to</Label>
                  <Input 
                    id="forwardTo" 
                    type="email" 
                    placeholder="you@example.com" 
                    value={newForwardTo} 
                    onChange={(e) => setNewForwardTo(e.target.value)}
                    required 
                    className="font-mono"
                  />
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={createForm.isPending} className="font-mono">
                    {createForm.isPending ? "Creating..." : "Create"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="rounded-md border border-border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="font-mono text-xs uppercase tracking-wider">Name</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">Token</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">Forward To</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider text-right">Submissions</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i} className="border-border">
                    <TableCell><Skeleton className="h-4 w-[150px]" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-[100px]" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-[200px]" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="h-4 w-[40px] ml-auto" /></TableCell>
                    <TableCell></TableCell>
                  </TableRow>
                ))
              ) : forms?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center font-mono text-muted-foreground">
                    No forms created yet.
                  </TableCell>
                </TableRow>
              ) : (
                forms?.map((form) => (
                  <TableRow key={form.id} className="border-border hover:bg-accent/50 transition-colors group">
                    <TableCell className="font-mono text-sm font-medium">
                      <Link href={`/forms/${form.id}`} className="hover:text-primary transition-colors">
                        {form.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <code className="bg-muted px-2 py-1 rounded text-xs font-mono text-muted-foreground">
                          {form.token}
                        </code>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-6 w-6" 
                          onClick={() => handleCopy(form.token, form.id)}
                        >
                          {copiedId === form.id ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-sm text-muted-foreground">
                      {form.forwardTo}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {form.submissionCount}
                    </TableCell>
                    <TableCell>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-8 w-8 opacity-0 group-hover:opacity-100 transition-all"
                        onClick={() => handleDelete(form.id, form.name)}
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
