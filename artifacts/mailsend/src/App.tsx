import { useEffect, useRef } from "react";
import { ClerkProvider, SignIn, SignUp, Show, useClerk } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { Switch, Route, useLocation, Router as WouterRouter, Redirect } from "wouter";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import { LandingPage } from "@/pages/landing";
import { Dashboard } from "@/pages/dashboard";
import { Emails } from "@/pages/emails";
import { EmailDetail } from "@/pages/email-detail";
import { Forms } from "@/pages/forms";
import { FormDetail } from "@/pages/form-detail";
import { ApiKeys } from "@/pages/api-keys";
import { Smtp } from "@/pages/smtp";
import { Webhooks } from "@/pages/webhooks";
import { Templates } from "@/pages/templates";
import { Suppressions } from "@/pages/suppressions";
import { DnsChecker } from "@/pages/dns-checker";
import { InboxPage } from "@/pages/inbox";

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const queryClient = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (
        prevUserIdRef.current !== undefined &&
        prevUserIdRef.current !== userId
      ) {
        queryClient.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, queryClient]);
  return null;
}

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY in .env file");
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "hsl(221, 83%, 53%)",
    colorBackground: "hsl(222, 47%, 9%)",
    colorForeground: "hsl(210, 40%, 98%)",
    colorMutedForeground: "hsl(215, 20.2%, 65.1%)",
    colorDanger: "hsl(0, 62.8%, 30.6%)",
    colorInput: "hsl(217.2, 32.6%, 17.5%)",
    colorInputForeground: "hsl(210, 40%, 98%)",
    colorNeutral: "hsl(215, 28%, 17%)",
    fontFamily: "'Space Mono', monospace",
    borderRadius: "0.3rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-card rounded-md w-[440px] max-w-full overflow-hidden border border-border",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-foreground font-mono font-bold tracking-tight text-xl",
    headerSubtitle: "text-muted-foreground font-mono text-sm",
    socialButtonsBlockButtonText: "text-foreground font-mono text-sm",
    formFieldLabel: "text-foreground font-mono text-sm font-medium",
    footerActionLink: "text-primary hover:text-primary/90 font-mono text-sm",
    footerActionText: "text-muted-foreground font-mono text-sm",
    dividerText: "text-muted-foreground font-mono text-xs",
    identityPreviewEditButton: "text-primary hover:text-primary/90",
    formFieldSuccessText: "text-green-500 font-mono text-sm",
    alertText: "text-destructive-foreground font-mono text-sm",
    logoBox: "mb-6 flex justify-center",
    logoImage: "w-10 h-10",
    socialButtonsBlockButton: "border-border hover:bg-accent hover:text-accent-foreground rounded-sm transition-colors",
    formButtonPrimary: "bg-primary text-primary-foreground hover:bg-primary/90 rounded-sm font-mono font-bold font-sm transition-colors",
    formFieldInput: "bg-background border-border text-foreground rounded-sm font-mono focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background",
    footerAction: "mt-6",
    dividerLine: "bg-border",
    alert: "bg-destructive text-destructive-foreground border-none rounded-sm",
    otpCodeFieldInput: "bg-background border-border text-foreground rounded-sm",
    formFieldRow: "mb-4",
    main: "px-6 py-8",
  },
};

function SignInPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
    </div>
  );
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in">
        <Redirect to="/dashboard" />
      </Show>
      <Show when="signed-out">
        <LandingPage />
      </Show>
    </>
  );
}

function ProtectedRoute({ component: Component, ...rest }: { component: React.ComponentType; [key: string]: any }) {
  return (
    <>
      <Show when="signed-in">
        <Component {...rest} />
      </Show>
      <Show when="signed-out">
        <Redirect to="/" />
      </Show>
    </>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <TooltipProvider>
          <Switch>
            <Route path="/" component={HomeRedirect} />
            <Route path="/sign-in/*?" component={SignInPage} />
            <Route path="/sign-up/*?" component={SignUpPage} />
            <Route path="/dashboard"><ProtectedRoute component={Dashboard} /></Route>
            <Route path="/emails"><ProtectedRoute component={Emails} /></Route>
            <Route path="/emails/:id"><ProtectedRoute component={EmailDetail} /></Route>
            <Route path="/forms"><ProtectedRoute component={Forms} /></Route>
            <Route path="/forms/:id"><ProtectedRoute component={FormDetail} /></Route>
            <Route path="/api-keys"><ProtectedRoute component={ApiKeys} /></Route>
            <Route path="/smtp"><ProtectedRoute component={Smtp} /></Route>
            <Route path="/webhooks"><ProtectedRoute component={Webhooks} /></Route>
            <Route path="/templates"><ProtectedRoute component={Templates} /></Route>
            <Route path="/suppressions"><ProtectedRoute component={Suppressions} /></Route>
            <Route path="/dns-checker"><ProtectedRoute component={DnsChecker} /></Route>
            <Route path="/inbox"><ProtectedRoute component={InboxPage} /></Route>
            <Route component={NotFound} />
          </Switch>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  // Enforce dark mode on the document
  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
