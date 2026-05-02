import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import {
  useListWebhooks,
  useCreateWebhook,
  useDeleteWebhook,
  useListWebhookDeliveries,
  CreateWebhookBodyEventsItem,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Webhook, Plus, Trash2, ChevronDown, ChevronRight, CheckCircle2, XCircle, Copy } from "lucide-react";
import { format } from "date-fns";

const EVENT_OPTIONS = [
  { value: "email.sent", label: "Email Sent", description: "Fires when an email is delivered successfully" },
  { value: "email.failed", label: "Email Failed", description: "Fires when an email fails to deliver" },
];

export function Webhooks() {
  const { toast } = useToast();
  const { data: webhooks, isLoading, refetch } = useListWebhooks();
  const createMutation = useCreateWebhook();
  const deleteMutation = useDeleteWebhook();

  const [showForm, setShowForm] = useState(false);
  const [url, setUrl] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<string[]>(["email.sent", "email.failed"]);
  const [expandedWebhook, setExpandedWebhook] = useState<string | null>(null);
  const [newSecret, setNewSecret] = useState<{ id: string; secret: string } | null>(null);

  function toggleEvent(event: string) {
    setSelectedEvents((prev) =>
      prev.includes(event) ? prev.filter((e) => e !== event) : [...prev, event],
    );
  }

  async function handleCreate() {
    if (!url.trim()) {
      toast({ title: "URL is required", variant: "destructive" });
      return;
    }
    if (selectedEvents.length === 0) {
      toast({ title: "Select at least one event", variant: "destructive" });
      return;
    }
    try {
      new URL(url);
    } catch {
      toast({ title: "Invalid URL", variant: "destructive" });
      return;
    }

    createMutation.mutate(
      { data: { url, events: selectedEvents as CreateWebhookBodyEventsItem[] } },
      {
        onSuccess: (data) => {
          setNewSecret({ id: data.id, secret: data.secret });
          setShowForm(false);
          setUrl("");
          setSelectedEvents(["email.sent", "email.failed"]);
          refetch();
          toast({ title: "Webhook created" });
        },
        onError: () => {
          toast({ title: "Failed to create webhook", variant: "destructive" });
        },
      },
    );
  }

  async function handleDelete(id: string) {
    deleteMutation.mutate(
      { id },
      {
        onSuccess: () => {
          if (newSecret?.id === id) setNewSecret(null);
          refetch();
          toast({ title: "Webhook deleted" });
        },
        onError: () => {
          toast({ title: "Failed to delete webhook", variant: "destructive" });
        },
      },
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold font-mono tracking-tight">Webhooks</h1>
            <p className="text-muted-foreground font-mono text-sm mt-1">
              Get notified in real-time when emails are sent or fail.
            </p>
          </div>
          <Button
            onClick={() => setShowForm((s) => !s)}
            className="font-mono gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Endpoint
          </Button>
        </div>

        {/* Create form */}
        {showForm && (
          <div className="rounded-lg border border-border bg-card p-6 space-y-4">
            <h2 className="font-mono font-semibold text-sm">New Webhook Endpoint</h2>
            <div className="space-y-2">
              <label className="text-xs font-mono text-muted-foreground">Endpoint URL</label>
              <Input
                placeholder="https://yourapp.com/webhooks/mailsend"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="font-mono text-sm"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-mono text-muted-foreground">Events to listen for</label>
              <div className="space-y-2">
                {EVENT_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className="flex items-start gap-3 cursor-pointer group"
                  >
                    <input
                      type="checkbox"
                      checked={selectedEvents.includes(opt.value)}
                      onChange={() => toggleEvent(opt.value)}
                      className="mt-0.5 accent-primary"
                    />
                    <div>
                      <div className="text-sm font-mono font-medium">{opt.label}</div>
                      <div className="text-xs font-mono text-muted-foreground">{opt.description}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={handleCreate}
                disabled={createMutation.isPending}
                className="font-mono"
              >
                {createMutation.isPending ? "Creating..." : "Create Endpoint"}
              </Button>
              <Button variant="outline" onClick={() => setShowForm(false)} className="font-mono">
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* Secret reveal banner */}
        {newSecret && (
          <div className="rounded-lg border border-yellow-500/40 bg-yellow-500/10 p-4 space-y-2">
            <p className="text-sm font-mono font-semibold text-yellow-400">
              Save your signing secret — it won't be shown again.
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-xs font-mono bg-background border border-border rounded px-3 py-2 text-foreground break-all">
                {newSecret.secret}
              </code>
              <Button
                variant="outline"
                size="sm"
                className="font-mono shrink-0"
                onClick={() => {
                  navigator.clipboard.writeText(newSecret.secret);
                  toast({ title: "Copied to clipboard" });
                }}
              >
                <Copy className="w-3 h-3" />
              </Button>
            </div>
          </div>
        )}

        {/* Webhooks list */}
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-16 w-full rounded-lg" />
            ))}
          </div>
        ) : !webhooks || webhooks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <Webhook className="w-10 h-10 text-muted-foreground mb-4" />
            <p className="font-mono text-sm text-muted-foreground">No webhook endpoints yet.</p>
            <p className="font-mono text-xs text-muted-foreground mt-1">
              Add an endpoint to receive real-time event notifications.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {webhooks.map((webhook) => (
              <WebhookRow
                key={webhook.id}
                webhook={webhook}
                isExpanded={expandedWebhook === webhook.id}
                onToggle={() =>
                  setExpandedWebhook((prev) => (prev === webhook.id ? null : webhook.id))
                }
                onDelete={() => handleDelete(webhook.id)}
                deleting={deleteMutation.isPending}
              />
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

function WebhookRow({
  webhook,
  isExpanded,
  onToggle,
  onDelete,
  deleting,
}: {
  webhook: { id: string; url: string; events: string[]; isActive: boolean; createdAt: string };
  isExpanded: boolean;
  onToggle: () => void;
  onDelete: () => void;
  deleting: boolean;
}) {
  const { data: deliveries, isLoading: loadingDeliveries } = useListWebhookDeliveries(
    webhook.id,
    undefined,
    { query: { enabled: isExpanded, queryKey: [`/api/webhooks/${webhook.id}/deliveries`] as const } },
  );

  return (
    <div className="rounded-lg border border-border bg-card overflow-hidden">
      <div className="flex items-center gap-3 p-4">
        <button
          onClick={onToggle}
          className="flex-1 flex items-center gap-3 text-left min-w-0"
        >
          {isExpanded ? (
            <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
          ) : (
            <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
          )}
          <div className="min-w-0">
            <p className="font-mono text-sm font-medium truncate">{webhook.url}</p>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              {(webhook.events as string[]).map((e) => (
                <Badge key={e} variant="secondary" className="font-mono text-xs">
                  {e}
                </Badge>
              ))}
              <span className="text-xs font-mono text-muted-foreground">
                Added {format(new Date(webhook.createdAt), "MMM d, yyyy")}
              </span>
            </div>
          </div>
        </button>
        <div className="flex items-center gap-2 shrink-0">
          <Badge
            variant={webhook.isActive ? "default" : "secondary"}
            className="font-mono text-xs"
          >
            {webhook.isActive ? "Active" : "Inactive"}
          </Badge>
          <Button
            variant="ghost"
            size="sm"
            onClick={onDelete}
            disabled={deleting}
            className="text-destructive hover:text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {isExpanded && (
        <div className="border-t border-border px-4 pb-4">
          <p className="text-xs font-mono text-muted-foreground mt-3 mb-2">Recent Deliveries</p>
          {loadingDeliveries ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10 w-full rounded" />
              ))}
            </div>
          ) : !deliveries || deliveries.length === 0 ? (
            <p className="text-xs font-mono text-muted-foreground py-4 text-center">
              No deliveries yet. Send an email via the API to trigger this webhook.
            </p>
          ) : (
            <div className="space-y-1">
              {deliveries.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center gap-3 rounded px-3 py-2 bg-muted/40 text-xs font-mono"
                >
                  {d.status === "success" ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-green-500 shrink-0" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-destructive shrink-0" />
                  )}
                  <span className="text-muted-foreground w-24 shrink-0">
                    {d.responseCode ? `HTTP ${d.responseCode}` : "No response"}
                  </span>
                  <Badge variant="secondary" className="text-xs shrink-0">
                    {d.event}
                  </Badge>
                  <span className="text-muted-foreground ml-auto shrink-0">
                    {format(new Date(d.createdAt), "MMM d, HH:mm:ss")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
