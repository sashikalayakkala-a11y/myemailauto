import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import {
  useListTemplates,
  useCreateTemplate,
  useUpdateTemplate,
  useDeleteTemplate,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { FileText, Plus, Trash2, Edit2, X, Check, ChevronDown, ChevronRight } from "lucide-react";
import { format } from "date-fns";

type Template = {
  id: string;
  name: string;
  subject: string;
  htmlBody: string;
  textBody?: string | null;
  createdAt: string;
  updatedAt: string;
};

function TemplateForm({
  initial,
  onSave,
  onCancel,
  saving,
}: {
  initial?: Partial<Template>;
  onSave: (data: { name: string; subject: string; htmlBody: string; textBody: string }) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [subject, setSubject] = useState(initial?.subject ?? "");
  const [htmlBody, setHtmlBody] = useState(initial?.htmlBody ?? "");
  const [textBody, setTextBody] = useState(initial?.textBody ?? "");

  return (
    <div className="border border-border rounded-md p-4 space-y-3 bg-card">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-mono text-muted-foreground mb-1 block">Template Name *</label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="welcome-email"
            className="font-mono text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-mono text-muted-foreground mb-1 block">Subject *</label>
          <Input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Welcome, {{name}}!"
            className="font-mono text-sm"
          />
        </div>
      </div>
      <div>
        <label className="text-xs font-mono text-muted-foreground mb-1 block">
          HTML Body * <span className="text-primary">(Handlebars: {"{{variable}}"})</span>
        </label>
        <textarea
          value={htmlBody}
          onChange={(e) => setHtmlBody(e.target.value)}
          placeholder="<p>Hello {{name}}, welcome to {{appName}}!</p>"
          rows={8}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-y"
        />
      </div>
      <div>
        <label className="text-xs font-mono text-muted-foreground mb-1 block">Plain Text Body (optional)</label>
        <textarea
          value={textBody}
          onChange={(e) => setTextBody(e.target.value)}
          placeholder="Hello {{name}}, welcome to {{appName}}!"
          rows={3}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-y"
        />
      </div>
      <div className="flex gap-2 justify-end">
        <Button variant="outline" size="sm" onClick={onCancel} className="font-mono">
          <X className="h-4 w-4 mr-1" /> Cancel
        </Button>
        <Button
          size="sm"
          onClick={() => onSave({ name, subject, htmlBody, textBody })}
          disabled={!name || !subject || !htmlBody || saving}
          className="font-mono"
        >
          <Check className="h-4 w-4 mr-1" /> {saving ? "Saving…" : "Save Template"}
        </Button>
      </div>
    </div>
  );
}

export function Templates() {
  const { toast } = useToast();
  const { data: templates, isLoading, refetch } = useListTemplates();
  const createMutation = useCreateTemplate();
  const updateMutation = useUpdateTemplate();
  const deleteMutation = useDeleteTemplate();

  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  async function handleCreate(data: { name: string; subject: string; htmlBody: string; textBody: string }) {
    try {
      await createMutation.mutateAsync({ data: { name: data.name, subject: data.subject, htmlBody: data.htmlBody, textBody: data.textBody || undefined } });
      toast({ title: "Template created" });
      setShowCreate(false);
      refetch();
    } catch {
      toast({ title: "Failed to create template", variant: "destructive" });
    }
  }

  async function handleUpdate(id: string, data: { name: string; subject: string; htmlBody: string; textBody: string }) {
    try {
      await updateMutation.mutateAsync({ id, data: { name: data.name, subject: data.subject, htmlBody: data.htmlBody, textBody: data.textBody || undefined } });
      toast({ title: "Template updated" });
      setEditingId(null);
      refetch();
    } catch {
      toast({ title: "Failed to update template", variant: "destructive" });
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete template "${name}"?`)) return;
    try {
      await deleteMutation.mutateAsync({ id });
      toast({ title: "Template deleted" });
      refetch();
    } catch {
      toast({ title: "Failed to delete template", variant: "destructive" });
    }
  }

  return (
    <AppLayout>
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold font-mono tracking-tight">Email Templates</h1>
            <p className="text-sm text-muted-foreground font-mono mt-1">
              Reusable Handlebars templates. Send via <code className="text-primary">POST /api/emails/send-template</code>
            </p>
          </div>
          {!showCreate && (
            <Button onClick={() => setShowCreate(true)} className="font-mono" size="sm">
              <Plus className="h-4 w-4 mr-1" /> New Template
            </Button>
          )}
        </div>

        {showCreate && (
          <TemplateForm
            onSave={handleCreate}
            onCancel={() => setShowCreate(false)}
            saving={createMutation.isPending}
          />
        )}

        {/* Usage hint */}
        <div className="rounded-md bg-muted/40 border border-border p-4 font-mono text-xs text-muted-foreground space-y-1">
          <p className="text-foreground font-semibold mb-1">How to send a template via API:</p>
          <pre className="text-xs overflow-x-auto whitespace-pre-wrap">{`curl -X POST https://your-domain/api/emails/send-template \\
  -H "x-api-key: ms_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "templateId": "TEMPLATE_ID",
    "to": "user@example.com",
    "variables": { "name": "Alice", "appName": "MyApp" }
  }'`}</pre>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
          </div>
        ) : !templates || templates.length === 0 ? (
          <div className="text-center py-16 border border-dashed border-border rounded-md">
            <FileText className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="font-mono text-muted-foreground">No templates yet. Create your first one above.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {templates.map((t) => {
              const isEditing = editingId === t.id;
              const isExpanded = expandedId === t.id;
              return (
                <div key={t.id} className="border border-border rounded-md overflow-hidden">
                  {isEditing ? (
                    <div className="p-4">
                      <TemplateForm
                        initial={t as Template}
                        onSave={(data) => handleUpdate(t.id, data)}
                        onCancel={() => setEditingId(null)}
                        saving={updateMutation.isPending}
                      />
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between p-4 bg-card">
                        <button
                          className="flex items-center gap-2 flex-1 text-left"
                          onClick={() => setExpandedId(isExpanded ? null : t.id)}
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                          )}
                          <FileText className="h-4 w-4 text-primary" />
                          <span className="font-mono font-semibold text-sm">{t.name}</span>
                          <span className="text-muted-foreground font-mono text-xs">— {t.subject}</span>
                        </button>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="font-mono text-xs hidden sm:inline-flex">
                            {format(new Date(t.updatedAt), "MMM d, yyyy")}
                          </Badge>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditingId(t.id)}
                            className="h-8 w-8 p-0"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(t.id, t.name)}
                            className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      {isExpanded && (
                        <div className="border-t border-border bg-muted/20 p-4 space-y-3">
                          <div>
                            <p className="text-xs font-mono text-muted-foreground mb-1">ID (use in API calls)</p>
                            <code className="text-xs font-mono bg-muted px-2 py-1 rounded text-primary">{t.id}</code>
                          </div>
                          <div>
                            <p className="text-xs font-mono text-muted-foreground mb-1">HTML Body Preview</p>
                            <pre className="text-xs font-mono bg-muted rounded p-3 overflow-x-auto whitespace-pre-wrap max-h-48">
                              {t.htmlBody}
                            </pre>
                          </div>
                          {t.textBody && (
                            <div>
                              <p className="text-xs font-mono text-muted-foreground mb-1">Plain Text</p>
                              <pre className="text-xs font-mono bg-muted rounded p-3 overflow-x-auto whitespace-pre-wrap max-h-24">
                                {t.textBody}
                              </pre>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
