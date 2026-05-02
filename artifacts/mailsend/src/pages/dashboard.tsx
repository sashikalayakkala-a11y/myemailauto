import { useGetDashboardStats, useGetEmailVolume, useGetRecentActivity } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Mail, AlertCircle, ClipboardList, Key, Server } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { format, parseISO } from "date-fns";
import { Badge } from "@/components/ui/badge";

export function Dashboard() {
  const { data: stats, isLoading: loadingStats } = useGetDashboardStats();
  const { data: volume, isLoading: loadingVolume } = useGetEmailVolume();
  const { data: activity, isLoading: loadingActivity } = useGetRecentActivity({ limit: 10 });

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold font-mono tracking-tight">Overview</h1>
          <p className="text-muted-foreground font-mono text-sm mt-1">Your infrastructure at a glance.</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Emails Sent Today"
            value={stats?.emailsSentToday}
            icon={Mail}
            loading={loadingStats}
          />
          <StatCard
            title="Failed Today"
            value={stats?.emailsFailed}
            icon={AlertCircle}
            loading={loadingStats}
            valueClass="text-destructive"
          />
          <StatCard
            title="Form Submissions"
            value={stats?.totalFormSubmissions}
            icon={ClipboardList}
            loading={loadingStats}
          />
          <StatCard
            title="SMTP Status"
            value={stats?.smtpConfigured ? "Configured" : "Not Configured"}
            icon={Server}
            loading={loadingStats}
            valueClass={stats?.smtpConfigured ? "text-green-500" : "text-muted-foreground"}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Chart */}
          <Card className="lg:col-span-2 border-border shadow-sm">
            <CardHeader>
              <CardTitle className="font-mono text-base">Volume (Last 30 Days)</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingVolume ? (
                <Skeleton className="h-[300px] w-full" />
              ) : volume && volume.length > 0 ? (
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={volume} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                      <XAxis 
                        dataKey="date" 
                        tickFormatter={(val) => format(parseISO(val), "MMM d")}
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis 
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: "hsl(var(--card))", 
                          borderColor: "hsl(var(--border))",
                          borderRadius: "var(--radius)",
                          fontFamily: "var(--font-mono)"
                        }}
                        labelFormatter={(val) => format(parseISO(val as string), "MMM d, yyyy")}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="sent" 
                        name="Sent"
                        stroke="hsl(var(--primary))" 
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 4 }}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="failed" 
                        name="Failed"
                        stroke="hsl(var(--destructive))" 
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-muted-foreground font-mono text-sm border border-dashed border-border rounded-md">
                  No data available
                </div>
              )}
            </CardContent>
          </Card>

          {/* Activity Feed */}
          <Card className="border-border shadow-sm flex flex-col">
            <CardHeader>
              <CardTitle className="font-mono text-base">Recent Activity</CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto">
              {loadingActivity ? (
                <div className="space-y-4">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex gap-3">
                      <Skeleton className="w-2 h-2 rounded-full mt-2" />
                      <div className="space-y-2 flex-1">
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-3 w-24" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : activity && activity.length > 0 ? (
                <div className="space-y-6">
                  {activity.map((item) => (
                    <div key={item.id} className="relative pl-4 border-l border-border/50 pb-2 last:pb-0">
                      <div className="absolute w-2 h-2 rounded-full bg-primary -left-[4.5px] top-1.5" />
                      <p className="text-sm font-mono text-foreground">{item.description}</p>
                      <p className="text-xs font-mono text-muted-foreground mt-1">
                        {format(parseISO(item.createdAt), "MMM d, h:mm a")}
                      </p>
                      {item.type === "email_failed" && (
                        <Badge variant="destructive" className="mt-2 font-mono text-xs">Failed</Badge>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground font-mono text-sm">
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
  icon: Icon, 
  loading,
  valueClass = ""
}: { 
  title: string; 
  value?: number | string; 
  icon: React.ElementType;
  loading: boolean;
  valueClass?: string;
}) {
  return (
    <Card className="border-border shadow-sm hover:border-primary/50 transition-colors">
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
        <CardTitle className="text-sm font-medium font-mono text-muted-foreground">
          {title}
        </CardTitle>
        <Icon className="w-4 h-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-8 w-20" />
        ) : (
          <div className={`text-2xl font-bold font-mono ${valueClass}`}>
            {value !== undefined ? value : "-"}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
