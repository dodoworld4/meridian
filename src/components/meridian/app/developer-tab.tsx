"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRound, RefreshCw, TriangleAlert, Webhook, Globe, Activity, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { EmptyState, Spinner } from "@/components/meridian/app/ui-bits";
import { api, type DeveloperDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import { ChatGptCard } from "@/components/meridian/connect/chatgpt-card";
import { ClaudeCard } from "@/components/meridian/connect/claude-card";

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function DeveloperTab() {
  const { toast } = useToast();
  const [dev, setDev] = useState<DeveloperDto | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const [webhookUrl, setWebhookUrl] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [rotating, setRotating] = useState(false);
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [testing, setTesting] = useState(false);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      const res = await api.getDeveloper();
      setDev(res);
      setWebhookUrl(res.webhookUrl || "");
    } catch (err) {
      toast({ title: "Could not load developer settings", description: err instanceof Error ? err.message : "Please try again.", variant: "destructive" });
      setLoadFailed(true);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  async function rotateKey() {
    setRotating(true);
    try {
      const res = await api.rotateApiKey();
      setDev(res.developer);
      setNewKey(res.key);
      toast({ title: "API key rotated", description: "The previous key was revoked immediately." });
    } catch (err) {
      toast({ title: "Could not rotate the key", description: err instanceof Error ? err.message : "Please try again.", variant: "destructive" });
    } finally {
      setRotating(false);
    }
  }

  async function copyKey() {
    if (!newKey) return;
    try {
      await navigator.clipboard.writeText(newKey);
      toast({ title: "API key copied" });
    } catch {
      toast({ title: "Copy failed", description: "Select the key text and copy it manually.", variant: "destructive" });
    }
  }

  async function saveWebhook() {
    const url = webhookUrl.trim();
    if (!url) {
      toast({ title: "Enter a webhook URL", variant: "destructive" });
      return;
    }
    setSavingWebhook(true);
    try {
      const res = await api.saveWebhook(url);
      setDev(res.developer);
      setWebhookUrl(res.developer.webhookUrl || url);
      toast({ title: "Webhook saved", description: "Deliveries will be signed with your whsec secret." });
    } catch (err) {
      toast({ title: "Could not save the webhook", description: err instanceof Error ? err.message : "Please try again.", variant: "destructive" });
    } finally {
      setSavingWebhook(false);
    }
  }

  async function runTest() {
    setTesting(true);
    try {
      const res = await api.testWebhook();
      setDev(res.developer);
      toast({ title: "Test event sent", description: res.developer.lastTestStatus || "Delivery simulated." });
    } catch (err) {
      toast({ title: "Test failed", description: err instanceof Error ? err.message : "Please try again.", variant: "destructive" });
    } finally {
      setTesting(false);
    }
  }

  if (dev === null) {
    if (loadFailed) {
      return (
        <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-8">
          <EmptyState
            icon={<KeyRound className="h-5 w-5" />}
            title="Developer settings unavailable"
            description="We couldn't reach the developer platform service. Nothing was lost — try again."
            action={
              <Button variant="outline" className="border-line2" onClick={() => void load()}>
                Try again
              </Button>
            }
          />
        </div>
      );
    }
    return (
      <div className="flex items-center justify-center py-32">
        <Spinner className="text-gold" />
      </div>
    );
  }

  const sampleKey = dev.apiKeyPrefix ? `${dev.apiKeyPrefix}…` : "mrk_live_YOUR_KEY";

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-8">
      <p className="mono-label">DEVELOPER PLATFORM</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">API keys &amp; webhooks</h1>
      <p className="mt-1.5 text-sm text-inkmuted">Automate Meridian from your own stack — REST endpoints, signed webhooks.</p>

      <div className="mt-7 space-y-4">
        <div>
          <p className="mono-label">AI ASSISTANT CONNECTIONS</p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight">Connect Claude and ChatGPT</h2>
          <p className="mt-1 text-sm text-inkmuted">Use your own AI assistants to research prospects and work with campaigns, leads and drafts in this Meridian workspace.</p>
        </div>
        <ClaudeCard />
        <ChatGptCard />
      </div>

      {/* API key */}
      <div className="glass mt-7 rounded-xl p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <p className="mono-label text-[9.5px]">API KEY</p>
          <KeyRound className="h-4 w-4 text-gold" />
        </div>

        {dev.apiKeyPrefix ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <code className="rounded-md border border-line2 bg-ink/5 px-2.5 py-1 font-mono text-xs text-gold">{dev.apiKeyPrefix}…</code>
              {dev.keyCreatedAt && <span className="text-xs text-inkfaint">Created {new Date(dev.keyCreatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span>}
            </div>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 border-destructive/40 text-destructive hover:bg-destructive/10" disabled={rotating}>
                  {rotating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Rotate key
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="border-line bg-popover">
                <AlertDialogHeader>
                  <AlertDialogTitle>Rotate API key?</AlertDialogTitle>
                  <AlertDialogDescription>
                    The current key stops working immediately — anything calling the Meridian API with it will get 401s. The new key is shown exactly once, so copy it straight away.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => void rotateKey()}>Rotate key</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        ) : (
          <div className="mt-4 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium tracking-tight">No API key yet</p>
              <p className="mt-1 text-xs text-inkmuted">Generate a key to authenticate requests to the Meridian REST API from your own stack.</p>
            </div>
            <Button onClick={() => void rotateKey()} disabled={rotating} className="bg-gold text-black hover:bg-gold/90">
              {rotating ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />} Generate API key
            </Button>
          </div>
        )}

        {newKey && (
          <div className="mt-5 space-y-2.5">
            <p className="flex items-center gap-1.5 rounded-md border border-[color:var(--amber)]/40 bg-[color:var(--amber)]/10 px-3 py-2 text-xs text-[color:var(--amber)]">
              <TriangleAlert className="h-3.5 w-3.5 flex-none" /> Copy it now — this is the only time the full key is shown.
            </p>
            <div className="flex flex-wrap items-stretch gap-2">
              <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg border border-line bg-black/40 px-3 py-2.5 font-mono text-xs text-ink">{newKey}</code>
              <Button variant="outline" className="border-line2" onClick={() => void copyKey()}>
                Copy
              </Button>
              <Button variant="ghost" className="text-inkfaint hover:text-ink" onClick={() => setNewKey(null)}>
                Done
              </Button>
            </div>
          </div>
        )}

        {/* Quickstart sample */}
        <div className="mt-5 border-t border-line pt-5">
          <p className="mono-label text-[9.5px]">QUICKSTART</p>
          <pre className="mt-3 overflow-x-auto rounded-lg border border-line bg-black/40 p-4 font-mono text-xs leading-relaxed">
            <span className="text-inkfaint">{"# List campaigns → research status → pull researched leads\n"}</span>
            <span className="text-inkmuted">{"curl https://api.meridian.dev/v1/campaigns \\\n"}</span>
            <span className="text-inkmuted">{"  -H \"Authorization: Bearer "}</span>
            <span className="text-gold">{sampleKey}</span>
            <span className="text-inkmuted">{"\" \\\n"}</span>
            <span className="text-inkmuted">{"  -H \"Content-Type: application/json\""}</span>
          </pre>
        </div>
      </div>

      {/* Webhooks */}
      <div className="glass mt-4 rounded-xl p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <p className="mono-label text-[9.5px]">WEBHOOKS</p>
          <Webhook className="h-4 w-4 text-gold" />
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Input
            type="url"
            placeholder="https://yourapp.com/hooks/meridian"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            className="min-w-0 flex-1 border-line2 bg-ink/5 font-mono text-xs"
            aria-label="Webhook endpoint URL"
          />
          <Button onClick={() => void saveWebhook()} disabled={savingWebhook} className="bg-gold text-black hover:bg-gold/90">
            {savingWebhook ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />} Save
          </Button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5 rounded-lg border border-line bg-ink/[0.03] p-3">
          {dev.webhookSecretMasked ? (
            <>
              <Badge variant="outline" className="flex-none border-line2 bg-ink/5 font-mono text-[10px] tracking-wider text-inkmuted">
                {dev.webhookSecretMasked}
              </Badge>
              <p className="min-w-0 flex-1 text-xs text-inkfaint">Signing secret — rotate by saving a new URL.</p>
            </>
          ) : (
            <p className="min-w-0 flex-1 text-xs text-inkfaint">No signing secret yet — save a webhook URL to provision one.</p>
          )}
          <Button
            variant="outline"
            size="sm"
            className="h-8 flex-none border-goldline text-gold hover:bg-goldsoft"
            disabled={!dev.webhookUrl || testing}
            onClick={() => void runTest()}
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Send test event
          </Button>
        </div>

        {/* Delivery log */}
        <div className="mt-5 border-t border-line pt-4">
          <div className="flex items-center justify-between">
            <p className="mono-label text-[9.5px]">DELIVERY LOG</p>
            {dev.lastTestAt && <p className="text-[11px] text-inkfaint">Last test {timeAgo(dev.lastTestAt)} · {dev.lastTestStatus}</p>}
          </div>
          <div className="mt-3 space-y-2.5">
            {dev.deliveries.length === 0 ? (
              <p className="text-sm text-inkfaint">No deliveries yet.</p>
            ) : (
              dev.deliveries.slice(0, 5).map((d) => (
                <div key={d.at} className="flex items-start gap-2.5">
                  <span className={cn("mt-1.5 h-1.5 w-1.5 flex-none rounded-full", d.ok ? "bg-emerald-400" : "bg-red-400")} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-[11px] uppercase tracking-wider text-ink">{d.event}</p>
                      <p className="flex-none text-[11px] text-inkfaint">{timeAgo(d.at)}</p>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-inkmuted">{d.message}</p>
                  </div>
                </div>
              ))
            )}
          </div>
          {dev.deliveries.length > 0 && (
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-inkfaint">
              <Activity className="h-3 w-3 flex-none text-gold" /> Showing the latest {Math.min(dev.deliveries.length, 5)} of {dev.deliveries.length} deliveries.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
