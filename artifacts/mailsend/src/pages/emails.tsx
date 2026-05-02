import { useState } from "react";
import { useListEmails } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { format, parseISO } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function Emails() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);

  const statusParam = statusFilter === "all" ? undefined : statusFilter as any;
  const { data, isLoading } = useListEmails({ page, limit: 50, status: statusParam });

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold font-mono tracking-tight">Emails</h1>
            <p className="text-muted-foreground font-mono text-sm mt-1">Log of all outgoing messages.</p>
          </div>
          <div className="w-48">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="font-mono">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="font-mono">All Statuses</SelectItem>
                <SelectItem value="sent" className="font-mono">Sent</SelectItem>
                <SelectItem value="queued" className="font-mono">Queued</SelectItem>
                <SelectItem value="failed" className="font-mono">Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="rounded-md border border-border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="font-mono text-xs uppercase tracking-wider">To</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">Subject</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">Status</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider text-right">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i} className="border-border">
                    <TableCell><Skeleton className="h-4 w-[200px]" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-[300px]" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-[60px] rounded-full" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="h-4 w-[100px] ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : data?.emails.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center font-mono text-muted-foreground">
                    No emails found.
                  </TableCell>
                </TableRow>
              ) : (
                data?.emails.map((email) => (
                  <TableRow key={email.id} className="border-border hover:bg-accent/50 transition-colors group cursor-pointer">
                    <TableCell className="font-mono text-sm">
                      <Link href={`/emails/${email.id}`} className="block w-full h-full text-foreground group-hover:text-primary transition-colors">
                        {email.to}
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-sm max-w-[300px] truncate text-muted-foreground">
                      <Link href={`/emails/${email.id}`} className="block w-full h-full">
                        {email.subject || "(No Subject)"}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/emails/${email.id}`} className="block w-full h-full">
                        <Badge 
                          variant={email.status === "sent" ? "default" : email.status === "failed" ? "destructive" : "secondary"}
                          className="font-mono text-xs"
                        >
                          {email.status}
                        </Badge>
                      </Link>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm text-muted-foreground">
                      <Link href={`/emails/${email.id}`} className="block w-full h-full">
                        {format(parseISO(email.createdAt), "MMM d, HH:mm:ss")}
                      </Link>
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
