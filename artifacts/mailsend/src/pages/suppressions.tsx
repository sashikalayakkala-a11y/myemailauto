import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import {
  useListSuppressions,
  useAddSuppression,
  useRemoveSuppression,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { ShieldOff, Plus, Trash2, AlertTriangle } from "lucide-react";
import { format } from "date-fns";

const REASON_LABELS: Record<string, { label: string; color: string }> = {
  bounced: { label: "Bounced", color: "text-red-400 border-red-400/40 bg-red-400/10" },
  complained: { label: "Complained", color: "text-orange-400 border-orange-400/40 bg-orange-400/10" },
  unsubscribed: { label: "Unsubscribed", color: "text-yellow-400 border-yellow-400/40 bg-yellow-400/10" },
  manual: { label: "Manual", color: "text-muted-foreground border-border bg-muted/30" },
};

export function Suppressions() {
  const { toast } = useToast();
  const { data: suppressions, isLoading, refetch } = useListSuppressions();
  const addMutation = useAddSuppression();
  const removeMutation = useRemoveSuppression();

  const [showAdd, setShowAdd] = useState(false);
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState<"bounced" | "complained" | "unsubscribed" | "manual">("manual");

  async function handleAdd() {
    if (!email.trim()) return;
    try {
      await addMutation.mutateAsync({ data: { email: email.trim(), reason } });
      toast({ title: "Address suppressed", description: email.trim() });
      setEmail("");
      setShowAdd(false);
      refetch();
    } catch {
      toast({ title: "Failed to add suppression", variant: "destructive" });
    }
  }

  async function handleRemove(id: string, addr: string) {
    if (!confirm(`Remove ${addr} from suppression list? Future emails to this address will be allowed.`)) return;
    try {
      await removeMutation.mutateAsync({ id });
      toast({ title: "Suppression removed" });
      refetch();
    } catch {
      toast({ title: "Failed to remove suppression", variant: "destructive" });
    }
  }

  return (
    <AppLayout>
      <div className="p-6 max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold font-mono tracking-tight">Suppression List</h1>
            <p className="text-sm text-muted-foreground font-mono mt-1">
              Addresses on this list are automatically blocked from receiving emails.
            </p>
          </div>
          {!showAdd && (
            <Button onClick={() => setShowAdd(true)} size="sm" className="font-mono">
              <Plus className="h-4 w-4 mr-1" /> Add Address
            </Button>
          )}
        </div>

        {/* Info banner */}
        <div className="flex gap-3 items-start rounded-md border border-yellow-500/30 bg-yellow-500/10 p-4 text-sm font-mono text-yellow-300">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <p>
            Emails sent to suppressed addresses are rejected before sending. This protects your sender reputation
            from bounce rates and spam complaints. Addresses are automatically suppressed when emails hard-bounce.
          </p>
        </div>

        {/* Add form */}
        {showAdd && (
          <div className="border border-border rounded-md p-4 space-y-3 bg-card">
            <h3 className="text-sm font-semibold font-mono">Add to Suppression List</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-mono text-muted-foreground mb-1 block">Email Address *</label>
                <Input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="font-mono text-sm"
                  type="email"
                  onKeyDown={(e) => e.key === "Enter" && handleAdd()}
                />
              </div>
              <div>
                <label className="text-xs font-mono text-muted-foreground mb-1 block">Reason</label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value as any)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="manual">Manual</option>
                  <option value="bounced">Bounced</option>
                  <option value="complained">Complained</option>
                  <option value="unsubscribed">Unsubscribed</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setShowAdd(false)} className="font-mono">
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleAdd}
                disabled={!email.trim() || addMutation.isPending}
                className="font-mono"
              >
                {addMutation.isPending ? "Adding…" : "Add to List"}
              </Button>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}
          </div>
        ) : !suppressions || suppressions.length === 0 ? (
          <div className="text-center py-16 border border-dashed border-border rounded-md">
            <ShieldOff className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="font-mono text-muted-foreground">No suppressed addresses. Your list is clean.</p>
          </div>
        ) : (
          <div className="border border-border rounded-md overflow-hidden">
            <table className="w-full text-sm font-mono">
              <thead className="border-b border-border bg-muted/30">
                <tr>
                  <th className="text-left px-4 py-3 text-xs text-muted-foreground font-medium">Email Address</th>
                  <th className="text-left px-4 py-3 text-xs text-muted-foreground font-medium">Reason</th>
                  <th className="text-left px-4 py-3 text-xs text-muted-foreground font-medium">Suppressed On</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {suppressions.map((s) => {
                  const { label, color } = REASON_LABELS[s.reason] ?? REASON_LABELS.manual;
                  return (
                    <tr key={s.id} className="bg-card hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3 text-foreground">{s.email}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-mono ${color}`}>
                          {label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">
                        {format(new Date(s.createdAt), "MMM d, yyyy HH:mm")}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemove(s.id, s.email)}
                          className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="border-t border-border bg-muted/20 px-4 py-2 text-xs text-muted-foreground font-mono">
              {suppressions.length} address{suppressions.length !== 1 ? "es" : ""} suppressed
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
