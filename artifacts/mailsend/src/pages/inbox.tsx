import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import {
  useListInboundEmails,
  useGetInboundEmail,
  useDeleteInboundEmail,
  useMarkInboundEmailRead,
} from "@workspace/api-client-react";
import { useListApiKeys } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Inbox,
  Trash2,
  ArrowLeft,
  Copy,
  CheckCircle2,
  Circle,
  ChevronRight,
  ExternalLink,
  Info,
} from "lucide-react";
import { format } from "date-fns";

function SetupGuide({ apiKey }: { apiKey: string }) {
  const { toast } = useToast();
  const webhookUrl = `${window.location.origin.replace(/:\d+$/, "")}/api/inbound?apiKey=${apiKey}`;

  function copy(text: string, label: string) {
    navigator.clipboard.writeText(text);
    toast({ title: `${label} copied` });
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-3 items-start rounded-md border border-blue-500/30 bg-blue-500/5 p-4 text-sm font-mono text-blue-300">
        <Info className="h-4 w-4 mt-0.5 shrink-0" />
        <p>
          This inbox receives emails forwarded from an external service. Your webhook URL below
          accepts POST requests — wire it up to Cloudflare Email Workers, Mailgun inbound routing,
          or any forwarder that supports HTTP callbacks.
        </p>
      </div>

      <div className="rounded-md border border-border bg-card p-4 space-y-3">
        <p className="font-mono text-sm font-semibold text-foreground">Your Inbound Webhook URL</p>
        <div className="flex items-center gap-2">
          <code className="flex-1 text-xs font-mono bg-muted rounded px-3 py-2 text-primary break-all">
            {webhookUrl}
          </code>
          <Button variant="outline" size="sm" onClick={() => copy(webhookUrl, "Webhook URL")} className="shrink-0">
            <Copy className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {/* Cloudflare */}
        <details className="border border-border rounded-md overflow-hidden group">
          <summary className="flex items-center justify-between px-4 py-3 bg-card cursor-pointer font-mono text-sm font-semibold hover:bg-muted/30 transition-colors list-none">
            <span className="flex items-center gap-2">
              <span className="text-orange-400">★</span> Option 1 — Cloudflare Email Workers (Free, Recommended)
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground group-open:rotate-90 transition-transform" />
          </summary>
          <div className="px-4 py-4 border-t border-border bg-muted/10 space-y-3 font-mono text-xs text-muted-foreground">
            <p className="text-foreground font-semibold">Setup (10 minutes):</p>
            <ol className="space-y-2 list-decimal list-inside">
              <li>Go to <span className="text-primary">Cloudflare Dashboard → Email → Email Routing</span></li>
              <li>Enable Email Routing for your domain and add a catch-all or specific address rule</li>
              <li>In the rule destination, choose <span className="text-primary">Worker</span> instead of email address</li>
              <li>Create a Worker with the code below and deploy it</li>
            </ol>
            <div className="mt-3">
              <p className="text-foreground font-semibold mb-2">Cloudflare Worker script:</p>
              <div className="relative">
                <pre className="bg-muted rounded p-3 overflow-x-auto text-xs leading-relaxed whitespace-pre">{`export default {
  async email(message, env, ctx) {
    const raw = await new Response(message.raw).text();

    await fetch("${webhookUrl}", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        from: message.from,
        to: message.to,
        subject: message.headers.get("subject") || "(no subject)",
        text: raw,
      }),
    });
  },
};`}</pre>
                <Button
                  variant="outline"
                  size="sm"
                  className="absolute top-2 right-2 h-7 text-xs"
                  onClick={() =>
                    copy(
                      `export default {\n  async email(message, env, ctx) {\n    const raw = await new Response(message.raw).text();\n    await fetch("${webhookUrl}", {\n      method: "POST",\n      headers: { "Content-Type": "application/json" },\n      body: JSON.stringify({\n        from: message.from,\n        to: message.to,\n        subject: message.headers.get("subject") || "(no subject)",\n        text: raw,\n      }),\n    });\n  },\n};`,
                      "Worker code",
                    )
                  }
                >
                  <Copy className="h-3 w-3 mr-1" /> Copy
                </Button>
              </div>
            </div>
            <p>
              Cloudflare Email Routing is free. Your domain's MX records point to Cloudflare,
              which runs the Worker on every incoming email and forwards the payload here.
            </p>
          </div>
        </details>

        {/* Mailgun */}
        <details className="border border-border rounded-md overflow-hidden group">
          <summary className="flex items-center justify-between px-4 py-3 bg-card cursor-pointer font-mono text-sm font-semibold hover:bg-muted/30 transition-colors list-none">
            <span>Option 2 — Mailgun Inbound Routing</span>
            <ChevronRight className="h-4 w-4 text-muted-foreground group-open:rotate-90 transition-transform" />
          </summary>
          <div className="px-4 py-4 border-t border-border bg-muted/10 space-y-2 font-mono text-xs text-muted-foreground">
            <ol className="space-y-2 list-decimal list-inside">
              <li>In Mailgun dashboard go to <span className="text-primary">Receiving → Create Route</span></li>
              <li>Expression type: <code>match_recipient(".*@yourdomain.com")</code></li>
              <li>Action: <code>forward("{webhookUrl}")</code></li>
              <li>Mailgun POSTs parsed email fields (from, recipient, subject, body-html, body-plain) — this platform accepts all of them automatically.</li>
            </ol>
            <p className="text-yellow-400 mt-2">Note: Mailgun free tier requires US region and has a 100 email/day limit.</p>
          </div>
        </details>

        {/* Generic / Zapier */}
        <details className="border border-border rounded-md overflow-hidden group">
          <summary className="flex items-center justify-between px-4 py-3 bg-card cursor-pointer font-mono text-sm font-semibold hover:bg-muted/30 transition-colors list-none">
            <span>Option 3 — Generic Webhook (Zapier, Make, n8n)</span>
            <ChevronRight className="h-4 w-4 text-muted-foreground group-open:rotate-90 transition-transform" />
          </summary>
          <div className="px-4 py-4 border-t border-border bg-muted/10 space-y-2 font-mono text-xs text-muted-foreground">
            <p>POST any JSON to the webhook URL with these fields:</p>
            <pre className="bg-muted rounded p-3 overflow-x-auto">{`{
  "from": "sender@example.com",
  "to": "you@yourdomain.com",
  "subject": "Hello",
  "html": "<p>Email body here</p>",
  "text": "Email body here"
}`}</pre>
            <p>Use this with Zapier Gmail triggers, Make.com Email modules, or n8n Email nodes to funnel any external email into this inbox.</p>
          </div>
        </details>
      </div>
    </div>
  );
}

function EmailRow({
  email,
  onClick,
  onDelete,
}: {
  email: any;
  onClick: () => void;
  onDelete: (e: React.MouseEvent) => void;
}) {
  return (
    <tr
      className="cursor-pointer hover:bg-muted/20 transition-colors"
      onClick={onClick}
    >
      <td className="px-4 py-3 w-5">
        {email.isRead ? (
          <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
        ) : (
          <Circle className="h-4 w-4 text-primary fill-primary" />
        )}
      </td>
      <td className="px-2 py-3 font-mono text-sm">
        <span className={email.isRead ? "text-muted-foreground" : "text-foreground font-semibold"}>
          {email.fromAddress}
        </span>
      </td>
      <td className="px-2 py-3 font-mono text-sm flex-1">
        <span className={email.isRead ? "text-muted-foreground" : "text-foreground"}>
          {email.subject}
        </span>
        {email.textBody && (
          <span className="text-muted-foreground ml-2 text-xs hidden sm:inline">
            — {email.textBody.slice(0, 60)}…
          </span>
        )}
      </td>
      <td className="px-2 py-3 text-xs font-mono text-muted-foreground whitespace-nowrap">
        {format(new Date(email.receivedAt), "MMM d, HH:mm")}
      </td>
      <td className="px-4 py-3 text-right">
        <Button
          variant="ghost"
          size="sm"
          className="h-7 w-7 p-0 text-destructive hover:text-destructive"
          onClick={onDelete}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </td>
    </tr>
  );
}

function EmailDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const { data: email, isLoading } = useGetInboundEmail({ id });
  const deleteMutation = useDeleteInboundEmail();
  const { toast } = useToast();

  async function handleDelete() {
    if (!confirm("Delete this email?")) return;
    await deleteMutation.mutateAsync({ id });
    toast({ title: "Email deleted" });
    onBack();
  }

  if (isLoading) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!email) return null;

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack} className="font-mono">
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>
        <div className="flex-1" />
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDelete}
          className="font-mono text-destructive hover:text-destructive"
        >
          <Trash2 className="h-4 w-4 mr-1" /> Delete
        </Button>
      </div>

      <div className="border border-border rounded-md bg-card overflow-hidden">
        <div className="p-4 border-b border-border space-y-1">
          <h2 className="font-mono font-bold text-lg">{email.subject}</h2>
          <div className="text-xs font-mono text-muted-foreground space-y-0.5">
            <p><span className="text-foreground">From:</span> {email.fromAddress}</p>
            <p><span className="text-foreground">To:</span> {email.toAddress}</p>
            <p><span className="text-foreground">Received:</span> {format(new Date(email.receivedAt), "PPpp")}</p>
          </div>
        </div>

        <div className="p-4">
          {email.htmlBody ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs">HTML</Badge>
              </div>
              <div
                className="prose prose-sm prose-invert max-w-none rounded bg-muted/30 p-4 text-sm font-sans"
                dangerouslySetInnerHTML={{ __html: email.htmlBody }}
              />
            </div>
          ) : email.textBody ? (
            <pre className="text-sm font-mono whitespace-pre-wrap text-foreground bg-muted/30 rounded p-4">
              {email.textBody}
            </pre>
          ) : (
            <p className="text-muted-foreground font-mono text-sm italic">No body content</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function InboxPage() {
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [page, setPage] = useState(1);

  const { data, isLoading, refetch } = useListInboundEmails({ page, limit: 20 });
  const { data: keysData } = useListApiKeys();
  const deleteMutation = useDeleteInboundEmail();
  const markReadMutation = useMarkInboundEmailRead();

  const emails = data?.emails ?? [];
  const total = data?.total ?? 0;
  const firstKey = keysData?.[0];

  async function handleDelete(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm("Delete this email?")) return;
    try {
      await deleteMutation.mutateAsync({ id });
      toast({ title: "Email deleted" });
      refetch();
    } catch {
      toast({ title: "Failed to delete", variant: "destructive" });
    }
  }

  if (selectedId) {
    return (
      <AppLayout>
        <EmailDetail id={selectedId} onBack={() => { setSelectedId(null); refetch(); }} />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold font-mono tracking-tight">Inbox</h1>
            <p className="text-sm text-muted-foreground font-mono mt-1">
              Emails forwarded to your platform via webhook.{" "}
              {total > 0 && <span>{total} email{total !== 1 ? "s" : ""} received.</span>}
            </p>
          </div>
          <Button
            variant={showSetup ? "secondary" : "outline"}
            size="sm"
            onClick={() => setShowSetup((v) => !v)}
            className="font-mono"
          >
            <ExternalLink className="h-4 w-4 mr-1" />
            {showSetup ? "Hide Setup" : "Setup Guide"}
          </Button>
        </div>

        {showSetup && (
          <SetupGuide apiKey={firstKey ? `[your-api-key]` : "[create-an-api-key-first]"} />
        )}

        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14 w-full" />)}
          </div>
        ) : emails.length === 0 ? (
          <div className="text-center py-16 border border-dashed border-border rounded-md space-y-3">
            <Inbox className="h-10 w-10 mx-auto text-muted-foreground" />
            <p className="font-mono text-muted-foreground">No emails received yet.</p>
            <Button
              variant="outline"
              size="sm"
              className="font-mono"
              onClick={() => setShowSetup(true)}
            >
              <ExternalLink className="h-4 w-4 mr-1" /> View Setup Guide
            </Button>
          </div>
        ) : (
          <>
            <div className="border border-border rounded-md overflow-hidden">
              <table className="w-full">
                <thead className="border-b border-border bg-muted/30">
                  <tr>
                    <th className="px-4 py-2 w-5"></th>
                    <th className="px-2 py-2 text-left text-xs font-mono text-muted-foreground font-medium">From</th>
                    <th className="px-2 py-2 text-left text-xs font-mono text-muted-foreground font-medium">Subject</th>
                    <th className="px-2 py-2 text-left text-xs font-mono text-muted-foreground font-medium">Received</th>
                    <th className="px-4 py-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {emails.map((email) => (
                    <EmailRow
                      key={email.id}
                      email={email}
                      onClick={() => setSelectedId(email.id)}
                      onDelete={(e) => handleDelete(email.id, e)}
                    />
                  ))}
                </tbody>
              </table>
            </div>

            {total > 20 && (
              <div className="flex justify-between items-center font-mono text-sm">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  Previous
                </Button>
                <span className="text-muted-foreground">
                  Page {page} of {Math.ceil(total / 20)}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page * 20 >= total}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
