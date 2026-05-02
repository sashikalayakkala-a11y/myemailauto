import { useGetForm, useListFormSubmissions } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useParams, Link } from "wouter";
import { format, parseISO } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Terminal, Copy, Check } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function FormDetail() {
  const params = useParams();
  const id = params.id as string;
  const { data: form, isLoading: loadingForm } = useGetForm(id, { query: { enabled: !!id, queryKey: [`/api/forms/${id}`] as const } });
  const { data: submissionsData, isLoading: loadingSubmissions } = useListFormSubmissions(id, undefined, { query: { enabled: !!id, queryKey: [`/api/forms/${id}/submissions`] as const } });
  
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const snippet = `<form action="https://api.mailsend.dev/v1/submit/${form?.token}" method="POST">
  <input type="email" name="email" required />
  <textarea name="message" required></textarea>
  <button type="submit">Send</button>
</form>`;

  const handleCopy = () => {
    navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Snippet copied to clipboard" });
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Link href="/forms" className="p-2 rounded-md hover:bg-accent transition-colors text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold font-mono tracking-tight">{form?.name || "Form Details"}</h1>
            <p className="text-muted-foreground font-mono text-sm mt-1">{id}</p>
          </div>
        </div>

        {loadingForm ? (
          <Skeleton className="h-40 w-full" />
        ) : form ? (
          <div className="grid gap-6 grid-cols-1 lg:grid-cols-3">
            
            <div className="lg:col-span-1 space-y-6">
              <Card className="border-border shadow-sm">
                <CardHeader>
                  <CardTitle className="font-mono text-base">Configuration</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <div className="text-xs font-mono font-medium text-muted-foreground uppercase tracking-wider mb-1">Token</div>
                    <code className="bg-muted px-2 py-1 rounded text-sm font-mono">{form.token}</code>
                  </div>
                  <div>
                    <div className="text-xs font-mono font-medium text-muted-foreground uppercase tracking-wider mb-1">Forwarding To</div>
                    <div className="font-mono text-sm">{form.forwardTo}</div>
                  </div>
                  <div>
                    <div className="text-xs font-mono font-medium text-muted-foreground uppercase tracking-wider mb-1">Total Submissions</div>
                    <div className="font-mono text-sm">{form.submissionCount}</div>
                  </div>
                  <div>
                    <div className="text-xs font-mono font-medium text-muted-foreground uppercase tracking-wider mb-1">Created</div>
                    <div className="font-mono text-sm">{format(parseISO(form.createdAt), "MMM d, yyyy")}</div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border shadow-sm">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="font-mono text-base flex items-center gap-2">
                    <Terminal className="w-4 h-4" /> HTML Snippet
                  </CardTitle>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleCopy}>
                    {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                  </Button>
                </CardHeader>
                <CardContent>
                  <pre className="text-xs font-mono text-muted-foreground bg-muted/50 p-4 rounded-md overflow-x-auto border border-border">
                    <code>{snippet}</code>
                  </pre>
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-2">
              <Card className="border-border shadow-sm h-full flex flex-col">
                <CardHeader>
                  <CardTitle className="font-mono text-base">Submissions</CardTitle>
                </CardHeader>
                <CardContent className="flex-1 p-0">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-border hover:bg-transparent">
                        <TableHead className="font-mono text-xs uppercase tracking-wider px-6">Date</TableHead>
                        <TableHead className="font-mono text-xs uppercase tracking-wider">Data</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loadingSubmissions ? (
                        Array.from({ length: 3 }).map((_, i) => (
                          <TableRow key={i} className="border-border">
                            <TableCell className="px-6"><Skeleton className="h-4 w-[100px]" /></TableCell>
                            <TableCell><Skeleton className="h-10 w-full" /></TableCell>
                          </TableRow>
                        ))
                      ) : submissionsData?.submissions.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={2} className="h-32 text-center font-mono text-muted-foreground px-6">
                            No submissions yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        submissionsData?.submissions.map((sub) => (
                          <TableRow key={sub.id} className="border-border">
                            <TableCell className="font-mono text-sm text-muted-foreground whitespace-nowrap px-6 align-top pt-4">
                              {format(parseISO(sub.submittedAt), "MMM d, HH:mm")}
                            </TableCell>
                            <TableCell className="py-4">
                              <div className="space-y-2">
                                {Object.entries(sub.data || {}).map(([key, value]) => (
                                  <div key={key} className="text-sm font-mono">
                                    <span className="font-bold text-foreground mr-2">{key}:</span>
                                    <span className="text-muted-foreground">{String(value)}</span>
                                  </div>
                                ))}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>

          </div>
        ) : (
          <div className="text-center py-12 font-mono text-muted-foreground">Form not found.</div>
        )}
      </div>
    </AppLayout>
  );
}
