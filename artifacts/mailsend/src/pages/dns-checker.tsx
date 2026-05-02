import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useCheckDns } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckCircle2, XCircle, Search, ShieldCheck, Info } from "lucide-react";

type DnsRecord = {
  valid: boolean;
  record?: string | null;
  detail: string;
};

type DnsResult = {
  domain: string;
  spf: DnsRecord;
  dkim: DnsRecord;
  dmarc: DnsRecord;
  overallScore: number;
};

function RecordCard({ label, icon, result }: { label: string; icon: React.ReactNode; result: DnsRecord }) {
  return (
    <div
      className={`rounded-md border p-4 space-y-2 ${
        result.valid
          ? "border-green-500/30 bg-green-500/5"
          : "border-red-500/30 bg-red-500/5"
      }`}
    >
      <div className="flex items-center gap-2">
        {result.valid ? (
          <CheckCircle2 className="h-5 w-5 text-green-400 shrink-0" />
        ) : (
          <XCircle className="h-5 w-5 text-red-400 shrink-0" />
        )}
        <span className="font-mono font-bold text-sm">{label}</span>
        <span
          className={`ml-auto text-xs font-mono px-2 py-0.5 rounded border ${
            result.valid
              ? "text-green-400 border-green-500/40 bg-green-500/10"
              : "text-red-400 border-red-500/40 bg-red-500/10"
          }`}
        >
          {result.valid ? "PASS" : "FAIL"}
        </span>
      </div>
      <p className="text-xs font-mono text-muted-foreground">{result.detail}</p>
      {result.record && (
        <pre className="text-xs font-mono bg-muted rounded px-3 py-2 overflow-x-auto whitespace-pre-wrap break-all">
          {result.record}
        </pre>
      )}
    </div>
  );
}

function ScoreBadge({ score }: { score: number }) {
  const colors = ["text-red-400", "text-orange-400", "text-yellow-400", "text-green-400"];
  const messages = ["Critical issues found", "Significant issues found", "Minor issues found", "All checks pass!"];
  const color = colors[score] ?? colors[0];
  const message = messages[score] ?? messages[0];
  return (
    <div className="flex items-center gap-3">
      <div className={`text-4xl font-black font-mono ${color}`}>{score}/3</div>
      <div>
        <p className={`font-mono font-semibold text-sm ${color}`}>{message}</p>
        <p className="text-xs font-mono text-muted-foreground">SPF + DKIM + DMARC checks</p>
      </div>
    </div>
  );
}

export function DnsChecker() {
  const [domain, setDomain] = useState("");
  const [dkimSelector, setDkimSelector] = useState("mail");
  const [queryParams, setQueryParams] = useState<{ domain: string; dkimSelector: string } | null>(null);

  const { data, isLoading, error } = useCheckDns(
    queryParams
      ? { domain: queryParams.domain, dkimSelector: queryParams.dkimSelector }
      : { domain: "" },
    { query: { enabled: !!queryParams, queryKey: [`/api/dns-check`, queryParams] as const } },
  );

  const result = data as DnsResult | undefined;

  function handleCheck() {
    if (!domain.trim()) return;
    setQueryParams({ domain: domain.trim().replace(/^https?:\/\//, "").split("/")[0], dkimSelector: dkimSelector.trim() || "mail" });
  }

  return (
    <AppLayout>
      <div className="p-6 max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold font-mono tracking-tight">DNS Health Checker</h1>
          <p className="text-sm text-muted-foreground font-mono mt-1">
            Verify SPF, DKIM, and DMARC records for your sending domain.
          </p>
        </div>

        {/* Why it matters */}
        <div className="flex gap-3 items-start rounded-md border border-border bg-muted/30 p-4 text-sm font-mono text-muted-foreground">
          <Info className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
          <p>
            Without correct DNS records, your emails will land in spam or be rejected. SPF authorizes your sending IP,
            DKIM provides a cryptographic signature, and DMARC tells receivers what to do when checks fail.
          </p>
        </div>

        {/* Input form */}
        <div className="border border-border rounded-md p-4 space-y-3 bg-card">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="text-xs font-mono text-muted-foreground mb-1 block">Domain *</label>
              <Input
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="yourdomain.com"
                className="font-mono text-sm"
                onKeyDown={(e) => e.key === "Enter" && handleCheck()}
              />
            </div>
            <div>
              <label className="text-xs font-mono text-muted-foreground mb-1 block">DKIM Selector</label>
              <Input
                value={dkimSelector}
                onChange={(e) => setDkimSelector(e.target.value)}
                placeholder="mail"
                className="font-mono text-sm"
              />
            </div>
          </div>
          <Button
            onClick={handleCheck}
            disabled={!domain.trim() || isLoading}
            className="font-mono w-full"
          >
            <Search className="h-4 w-4 mr-2" />
            {isLoading ? "Checking DNS…" : "Check DNS Records"}
          </Button>
        </div>

        {/* Results */}
        {isLoading && (
          <div className="text-center py-8 font-mono text-muted-foreground text-sm animate-pulse">
            Looking up DNS records for {queryParams?.domain}…
          </div>
        )}

        {error && (
          <div className="rounded-md border border-red-500/30 bg-red-500/10 p-4 font-mono text-sm text-red-400">
            DNS check failed. Make sure the domain is valid and DNS is reachable.
          </div>
        )}

        {result && !isLoading && (
          <div className="space-y-4">
            <div className="border border-border rounded-md p-4 bg-card flex items-center justify-between">
              <ScoreBadge score={result.overallScore} />
              <div className="text-right">
                <p className="text-xs font-mono text-muted-foreground">Domain checked</p>
                <p className="font-mono font-bold text-sm text-foreground">{result.domain}</p>
              </div>
            </div>

            <div className="space-y-3">
              <RecordCard label="SPF — Sender Policy Framework" icon={<ShieldCheck />} result={result.spf} />
              <RecordCard label={`DKIM — DomainKeys Identified Mail (selector: ${dkimSelector})`} icon={<ShieldCheck />} result={result.dkim} />
              <RecordCard label="DMARC — Domain-based Message Authentication" icon={<ShieldCheck />} result={result.dmarc} />
            </div>

            {result.overallScore < 3 && (
              <div className="rounded-md border border-border bg-muted/30 p-4 font-mono text-xs text-muted-foreground space-y-1">
                <p className="font-semibold text-foreground text-sm">Quick Fix Reference</p>
                <p><span className="text-primary">SPF:</span> Add TXT at @ → <code>v=spf1 include:yoursmtp.com ~all</code></p>
                <p><span className="text-primary">DKIM:</span> Generate keypair with openssl, add public key at <code>{dkimSelector}._domainkey.{result.domain}</code></p>
                <p><span className="text-primary">DMARC:</span> Add TXT at _dmarc → <code>v=DMARC1; p=none; rua=mailto:admin@{result.domain}</code></p>
                <p className="text-muted-foreground pt-1">DNS changes take up to 48 hours to propagate. Re-run this check after updating records.</p>
              </div>
            )}
          </div>
        )}

        {!queryParams && !isLoading && (
          <div className="text-center py-16 border border-dashed border-border rounded-md">
            <Search className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="font-mono text-muted-foreground">Enter your domain above and click Check DNS Records.</p>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
