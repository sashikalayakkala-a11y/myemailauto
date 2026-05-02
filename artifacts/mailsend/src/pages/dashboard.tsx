import { useState } from "react";
import { useGetDashboardStats, useGetEmailVolume, useGetRecentActivity } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Mail, AlertCircle, ClipboardList, Key, Server, MousePointerClick, Eye, TrendingUp } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { format, parseISO } from "date-fns";
import { Badge } from "@/components/ui/badge";

const CHART_LINES = [
  { key: "sent",   name: "Sent",   color: "hsl(var(--primary))" },
  { key: "opens",  name: "Opens",  color: "hsl(142 71% 45%)" },
  { key: "clicks", name: "Clicks", color: "hsl(262 83% 58%)" },
  { key: "failed", name: "Failed", color: "hsl(var(--destructive))" },
] as const;

type LineKey = (typeof CHART_LINES)[number]["key"];

export function Dashboard() {
  const { data: stats, isLoading: loadingStats } = useGetDashboardStats();
  const { data: volume, isLoading: loadingVolume } = useGetEmailVolume();
  const { data: activity, isLoading: loadingActivity } = useGetRecentActivity({ limit: 10 });

  const [hiddenLines, setHiddenLines] = useState<Set<LineKey>>(new Set());

  function toggleLine(key: LineKey) {
    setHiddenLines((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold font-mono tracking-tight">Overview</h1>
          <p className="text-muted-foreground font-mono text-sm mt-1">Your infrastructure at a glance.</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard
            title="Emails Sent Today"
            value={stats?.emailsSentToday}
            icon={Mail}
            loading={loadingStats}
          />
          <StatCard
            title="Open Rate"
            value={stats ? `${stats.openRate}%` : undefined}
            sub={stats ? `${stats.totalOpens} total opens` : undefined}
            icon={Eye}
            loading={loadingStats}
            valueClass="text-emerald-500"
          />
          <StatCard
            title="Click Rate"
            value={stats ? `${stats.clickRate}%` : undefined}
            sub={stats ? `${stats.totalClicks} total clicks` : undefined}
            icon={MousePointerClick}
            loading={loadingStats}
            valueClass="text-violet-500"
          />
          <StatCard
            title="Failed Emails"
            value={stats?.emailsFailed}
            icon={AlertCircle}
            loading={loadingStats}
            valueClass={stats?.emailsFailed ? "text-destructive" : ""}
          />
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard
            title="Total Sent"
            value={stats?.totalEmailsSent}
            icon={TrendingUp}
            loading={loadingStats}
          />
          <StatCard
            title="Form Submissions"
            value={stats?.totalFormSubmissions}
            icon={ClipboardList}
            loading={loadingStats}
          />
          <StatCard
            title="Active API Keys"
            value={stats?.totalApiKeys}
            icon={Key}
            loading={loadingStats}
          />
          <StatCard
            title="SMTP Status"
            value={stats?.smtpConfigured ? "Configured" : "Not Set"}
            icon={Server}
            loading={loadingStats}
            valueClass={stats?.smtpConfigured ? "text-emerald-500" : "text-muted-foreground"}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Chart */}
          <Card className="lg:col-span-2 border-border shadow-sm">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <CardTitle className="font-mono text-base">Volume (Last 30 Days)</CardTitle>
                {/* Interactive legend / toggles */}
                <div className="flex flex-wrap gap-3">
                  {CHART_LINES.map((l) => (
                    <button
                      key={l.key}
                      onClick={() => toggleLine(l.key)}
                      className={`flex items-center gap-1.5 text-xs font-mono transition-opacity ${hiddenLines.has(l.key) ? "opacity-30" : "opacity-100"}`}
                    >
                      <span
                        className="inline-block w-3 h-0.5 rounded-full"
                        style={{ backgroundColor: l.color }}
                      />
                      {l.name}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loadingVolume ? (
                <Skeleton className="h-[300px] w-full" />
              ) : volume && volume.length > 0 ? (
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={volume} margin={{ top: 5, right: 8, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                      <XAxis
                        dataKey="date"
                        tickFormatter={(val) => format(parseISO(val), "MMM d")}
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        width={32}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          borderColor: "hsl(var(--border))",
                          borderRadius: "var(--radius)",
                          fontFamily: "var(--font-mono)",
                          fontSize: 12,
                        }}
                        labelFormatter={(val) => format(parseISO(val as string), "MMM d, yyyy")}
                      />
                      {CHART_LINES.map((l) =>
                        hiddenLines.has(l.key) ? null : (
                          <Line
                            key={l.key}
                            type="monotone"
                            dataKey={l.key}
                            name={l.name}
                            stroke={l.color}
                            strokeWidth={2}
                            dot={false}
                            activeDot={{ r: 4 }}
                          />
                        )
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-muted-foreground font-mono text-sm border border-dashed border-border rounded-md">
                  No data yet — send your first email to see analytics
                </div>
              )}
            </CardContent>
          </Card>

          {/* Activity Feed */}
          <Card className="border-border shadow-sm flex flex-col">
            <CardHeader>
              <CardTitle className="font-mono text-base">Recent Activity</CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto max-h-[360px]">
              {loadingActivity ? (
                <div className="space-y-4">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex gap-3">
                      <Skeleton className="w-2 h-2 rounded-full mt-2 shrink-0" />
                      <div className="space-y-2 flex-1">
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-3 w-24" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : activity && activity.length > 0 ? (
                <div className="space-y-5">
                  {activity.map((item) => (
                    <div key={item.id} className="relative pl-4 border-l border-border/50 pb-1 last:pb-0">
                      <div
                        className={`absolute w-2 h-2 rounded-full -left-[4.5px] top-1.5 ${
                          item.type === "email_failed" ? "bg-destructive" : "bg-primary"
                        }`}
                      />
                      <p className="text-sm font-mono text-foreground leading-snug">{item.description}</p>
                      <p className="text-xs font-mono text-muted-foreground mt-1">
                        {format(parseISO(item.createdAt as unknown as string), "MMM d, h:mm a")}
                      </p>
                      {item.type === "email_failed" && (
                        <Badge variant="destructive" className="mt-1.5 font-mono text-xs">Failed</Badge>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground font-mono text-sm py-12">
                  No recent activity
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}

function StatCard({
  title,
  value,
  sub,
  icon: Icon,
  loading,
  valueClass = "",
}: {
  title: string;
  value?: number | string;
  sub?: string;
  icon: React.ElementType;
  loading: boolean;
  valueClass?: string;
}) {
  return (
    <Card className="border-border shadow-sm hover:border-primary/40 transition-colors">
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
        <CardTitle className="text-xs font-medium font-mono text-muted-foreground uppercase tracking-wider">
          {title}
        </CardTitle>
        <Icon className="w-4 h-4 text-muted-foreground shrink-0" />
      </CardHeader>
      <CardContent className="pt-0">
        {loading ? (
          <Skeleton className="h-8 w-20 mt-1" />
        ) : (
          <>
            <div className={`text-2xl font-bold font-mono ${valueClass}`}>
              {value !== undefined ? value : "—"}
            </div>
            {sub && (
              <p className="text-xs font-mono text-muted-foreground mt-1">{sub}</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
