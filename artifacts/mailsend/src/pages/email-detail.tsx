import { useGetEmail } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useParams, Link } from "wouter";
import { Badge } from "@/components/ui/badge";
import { format, parseISO } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Eye, MousePointerClick, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export function EmailDetail() {
  const params = useParams();
  const id = params.id as string;
  const { data: email, isLoading } = useGetEmail(id, { query: { enabled: !!id, queryKey: [`/api/emails/${id}`] as const } });

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Link href="/emails" className="p-2 rounded-md hover:bg-accent transition-colors text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold font-mono tracking-tight">Email Details</h1>
            <p className="text-muted-foreground font-mono text-sm mt-1">{id}</p>
          </div>
        </div>

        {isLoading ? (
          <Card className="border-border shadow-sm">
            <CardContent className="p-6 space-y-4">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-1/4" />
              <Skeleton className="h-32 w-full mt-8" />
            </CardContent>
          </Card>
        ) : email ? (
          <div className="grid gap-6">
            {/* Header card */}
            <Card className="border-border shadow-sm overflow-hidden">
              <div className="border-b border-border bg-muted/30 px-6 py-4 flex items-center justify-between">
                <Badge
                  variant={email.status === "sent" ? "default" : email.status === "failed" ? "destructive" : "secondary"}
                  className="font-mono text-xs uppercase"
                >
                  {email.status}
                </Badge>
                <div className="font-mono text-sm text-muted-foreground">
                  {format(parseISO(email.createdAt), "MMMM d, yyyy 'at' HH:mm:ss")}
                </div>
              </div>
              <CardContent className="p-0">
                <dl className="grid grid-cols-1 sm:grid-cols-2">
                  <div className="border-b border-border sm:border-r p-6">
                    <dt className="text-xs font-mono font-medium text-muted-foreground uppercase tracking-wider mb-2">From</dt>
                    <dd className="font-mono text-sm">{email.from}</dd>
                  </div>
                  <div className="border-b border-border p-6">
                    <dt className="text-xs font-mono font-medium text-muted-foreground uppercase tracking-wider mb-2">To</dt>
                    <dd className="font-mono text-sm">{email.to}</dd>
                  </div>
                  <div className="p-6 col-span-1 sm:col-span-2 border-b border-border bg-accent/20">
                    <dt className="text-xs font-mono font-medium text-muted-foreground uppercase tracking-wider mb-2">Subject</dt>
                    <dd className="font-mono text-base font-semibold">{email.subject || "(No Subject)"}</dd>
                  </div>
                  {email.errorMessage && (
                    <div className="p-6 col-span-1 sm:col-span-2 border-b border-border bg-destructive/10">
                      <dt className="text-xs font-mono font-medium text-destructive uppercase tracking-wider mb-2">Error Message</dt>
                      <dd className="font-mono text-sm text-destructive-foreground">{email.errorMessage}</dd>
                    </div>
                  )}
                </dl>
              </CardContent>
            </Card>

            {/* Engagement stats */}
            {email.status === "sent" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="border-border shadow-sm">
                  <CardContent className="p-6 flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                      <Eye className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Opens</p>
                      <p className="text-2xl font-bold font-mono">{email.openCount ?? 0}</p>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-border shadow-sm">
                  <CardContent className="p-6 flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-2/10">
                      <MousePointerClick className="w-5 h-5 text-chart-2" />
                    </div>
                    <div>
                      <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Link Clicks</p>
                      <p className="text-2xl font-bold font-mono">{email.clickCount ?? 0}</p>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-border shadow-sm">
                  <CardContent className="p-6 flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/10">
                      <Clock className="w-5 h-5 text-green-500" />
                    </div>
                    <div>
                      <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider">First Opened</p>
                      <p className="text-sm font-mono font-semibold">
                        {email.openedAt
                          ? format(parseISO(email.openedAt), "MMM d, HH:mm")
                          : <span className="text-muted-foreground font-normal">Not yet</span>}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            <div className="text-center text-muted-foreground font-mono text-sm p-8 border border-dashed border-border rounded-md">
              Message body retention is disabled. Tracking pixel and link rewriting are active for HTML emails.
            </div>
          </div>
        ) : (
          <div className="text-center py-12 font-mono text-muted-foreground">Email not found.</div>
        )}
      </div>
    </AppLayout>
  );
}
