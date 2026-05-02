import { Link, useLocation } from "wouter";
import { LayoutDashboard, Mail, Inbox, ClipboardList, Key, Settings, LogOut, Webhook, FileText, ShieldOff, Search } from "lucide-react";
import { useClerk } from "@clerk/react";
import { cn } from "@/lib/utils";

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Emails", href: "/emails", icon: Mail },
  { name: "Inbox", href: "/inbox", icon: Inbox },
  { name: "Templates", href: "/templates", icon: FileText },
  { name: "Forms", href: "/forms", icon: ClipboardList },
  { name: "Suppressions", href: "/suppressions", icon: ShieldOff },
  { name: "API Keys", href: "/api-keys", icon: Key },
  { name: "SMTP Config", href: "/smtp", icon: Settings },
  { name: "Webhooks", href: "/webhooks", icon: Webhook },
  { name: "DNS Checker", href: "/dns-checker", icon: Search },
];

export function Sidebar() {
  const [location] = useLocation();
  const { signOut } = useClerk();

  return (
    <div className="flex h-full w-64 flex-col border-r border-border bg-card">
      <div className="flex h-16 shrink-0 items-center px-6">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded bg-primary text-primary-foreground font-mono font-bold">
            MS
          </div>
          <span className="font-mono font-bold tracking-tight text-lg">MailSend</span>
        </Link>
      </div>
      
      <div className="flex flex-1 flex-col overflow-y-auto px-4 py-4">
        <nav className="flex-1 space-y-1">
          {navigation.map((item) => {
            const isActive = location === item.href || location.startsWith(item.href + "/");
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                  "group flex items-center rounded-md px-3 py-2 text-sm font-medium font-mono transition-colors"
                )}
              >
                <item.icon
                  className={cn(
                    isActive ? "text-accent-foreground" : "text-muted-foreground group-hover:text-foreground",
                    "mr-3 h-5 w-5 flex-shrink-0 transition-colors"
                  )}
                  aria-hidden="true"
                />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </div>
      
      <div className="flex shrink-0 border-t border-border p-4">
        <button
          onClick={() => signOut()}
          className="group flex w-full items-center rounded-md px-3 py-2 text-sm font-medium font-mono text-muted-foreground hover:bg-accent/50 hover:text-foreground transition-colors"
        >
          <LogOut className="mr-3 h-5 w-5 flex-shrink-0 text-muted-foreground group-hover:text-foreground transition-colors" aria-hidden="true" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
