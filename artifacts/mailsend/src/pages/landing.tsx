import { Link } from "wouter";
import { Check, Terminal, Mail, Settings, Shield, ClipboardList } from "lucide-react";

export function LandingPage() {
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  return (
    <div className="min-h-[100dvh] bg-background text-foreground selection:bg-primary selection:text-primary-foreground">
      <header className="absolute inset-x-0 top-0 z-50">
        <nav className="flex items-center justify-between p-6 lg:px-8" aria-label="Global">
          <div className="flex lg:flex-1">
            <a href="#" className="-m-1.5 p-1.5 flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded bg-primary text-primary-foreground font-mono font-bold">
                MS
              </div>
              <span className="font-mono font-bold tracking-tight text-xl">MailSend</span>
            </a>
          </div>
          <div className="flex flex-1 justify-end gap-x-6">
            <Link href={`${basePath}/sign-in`} className="text-sm font-mono font-semibold leading-6 text-foreground hover:text-primary transition-colors">
              Log in
            </Link>
            <Link href={`${basePath}/sign-up`} className="rounded-md bg-primary px-3 py-2 text-sm font-mono font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-all">
              Sign up
            </Link>
          </div>
        </nav>
      </header>

      <main className="isolate">
        {/* Hero section */}
        <div className="relative pt-14">
          <div className="py-24 sm:py-32 lg:pb-40">
            <div className="mx-auto max-w-7xl px-6 lg:px-8">
              <div className="mx-auto max-w-2xl text-center">
                <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-6xl font-mono">
                  Own your email infrastructure
                </h1>
                <p className="mt-6 text-lg leading-8 text-muted-foreground font-mono">
                  A precision tool for developers. Self-hosted API endpoints for sending emails and processing forms, without the per-email pricing.
                </p>
                <div className="mt-10 flex items-center justify-center gap-x-6">
                  <Link
                    href={`${basePath}/sign-up`}
                    className="rounded-md bg-primary px-5 py-3 text-sm font-mono font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-all"
                  >
                    Get started
                  </Link>
                  <a href="#features" className="text-sm font-mono font-semibold leading-6 text-foreground hover:text-primary transition-colors">
                    Learn more <span aria-hidden="true">→</span>
                  </a>
                </div>
              </div>
              
              <div className="mt-16 flow-root sm:mt-24">
                <div className="-m-2 rounded-xl bg-muted/50 p-2 ring-1 ring-inset ring-border lg:-m-4 lg:rounded-2xl lg:p-4">
                  <div className="rounded-md bg-card ring-1 ring-border p-4 shadow-2xl overflow-hidden">
                    <div className="flex items-center gap-2 mb-4 border-b border-border pb-4">
                      <div className="flex gap-1.5">
                        <div className="w-3 h-3 rounded-full bg-destructive"></div>
                        <div className="w-3 h-3 rounded-full bg-chart-4"></div>
                        <div className="w-3 h-3 rounded-full bg-green-500"></div>
                      </div>
                      <div className="text-xs font-mono text-muted-foreground ml-4 flex items-center gap-2">
                        <Terminal className="w-3 h-3" /> curl
                      </div>
                    </div>
                    <pre className="text-sm font-mono text-foreground overflow-x-auto p-4 bg-background rounded border border-border">
                      <code className="language-bash">
{`curl -X POST https://api.mailsend.dev/v1/emails \\
  -H "Authorization: Bearer ms_live_xxxxxxxxxxxxx" \\
  -H "Content-Type: application/json" \\
  -d '{
    "to": "user@example.com",
    "from": "Acme <hello@acme.com>",
    "subject": "Welcome to Acme",
    "html": "<strong>Hello!</strong>"
  }'`}
                      </code>
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Comparison Section */}
        <div id="features" className="mx-auto max-w-7xl px-6 lg:px-8 py-24 sm:py-32">
          <div className="mx-auto max-w-2xl lg:text-center mb-16">
            <h2 className="text-base font-mono font-semibold leading-7 text-primary">Why MailSend?</h2>
            <p className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl font-mono">
              Stop paying per email
            </p>
            <p className="mt-6 text-lg leading-8 text-muted-foreground font-mono">
              Traditional email APIs charge you for volume. MailSend lets you bring your own SMTP provider (AWS SES, Mailgun, Postmark) while giving you the modern API experience.
            </p>
          </div>

          <div className="mx-auto max-w-5xl mt-16 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
            
            <div className="rounded-2xl border border-border bg-card p-8 shadow-sm">
              <h3 className="text-lg font-mono font-semibold text-foreground flex items-center gap-2">
                <Settings className="w-5 h-5 text-primary" /> BYO SMTP
              </h3>
              <p className="mt-4 text-sm leading-6 text-muted-foreground font-mono">
                Connect any SMTP provider. Pay wholesale prices for email delivery while enjoying a modern API and dashboard.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-8 shadow-sm">
              <h3 className="text-lg font-mono font-semibold text-foreground flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-primary" /> Form Processing
              </h3>
              <p className="mt-4 text-sm leading-6 text-muted-foreground font-mono">
                Drop-in form endpoints. Collect submissions on static sites without needing a backend. Forward to your email.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-8 shadow-sm">
              <h3 className="text-lg font-mono font-semibold text-foreground flex items-center gap-2">
                <Shield className="w-5 h-5 text-primary" /> Total Control
              </h3>
              <p className="mt-4 text-sm leading-6 text-muted-foreground font-mono">
                Your data, your infrastructure. No black-box filtering or unexpected account suspensions.
              </p>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
}
