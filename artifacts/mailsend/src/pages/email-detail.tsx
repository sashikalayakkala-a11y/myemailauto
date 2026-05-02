import { useGetEmail } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useParams, Link } from "wouter";
import { Badge } from "@/components/ui/badge";
import { format, parseISO } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export function EmailDetail() {
  const params = useParams();
  const id = params.id as string;
  const { data: email, isLoading } = useGetEmail(id, { query: { enabled: !!id } });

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

            {/* Note: The API spec for Email doesn't include the body/html content. 
                In a real system it might, but we only have what's in the spec. */}
            <div className="text-center text-muted-foreground font-mono text-sm p-8 border border-dashed border-border rounded-md">
              Message body retention is disabled.
            </div>
          </div>
        ) : (
          <div className="text-center py-12 font-mono text-muted-foreground">Email not found.</div>
        )}
      </div>
    </AppLayout>
  );
}
