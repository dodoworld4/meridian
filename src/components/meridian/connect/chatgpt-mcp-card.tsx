"use client";

import { useEffect, useState } from "react";
import { Check, Copy, MessageSquareText } from "lucide-react";
import { CHATGPT_CONNECTION_PATH, CHATGPT_MCP_PATH, CHATGPT_SETUP_PATH } from "@/lib/chatgpt-connector";

export function ChatGptMcpCard() {
  const [serverUrl, setServerUrl] = useState("");
  const [connections, setConnections] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setServerUrl(window.location.origin + CHATGPT_MCP_PATH);
    const controller = new AbortController();
    fetch(CHATGPT_CONNECTION_PATH, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const data = await res.json();
        setConnections(data.connections);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not check connection status.");
      });
    return () => controller.abort();
  }, []);

  async function copy() {
    setNotice("");
    setError("");
    try {
      await navigator.clipboard.writeText(serverUrl);
      setCopied(true);
    } catch {
      setError("Select the server URL and copy it manually.");
    }
  }

  async function disconnect() {
    setDisconnecting(true);
    setNotice("");
    setError("");
    try {
      const res = await fetch(CHATGPT_CONNECTION_PATH, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setConnections(0);
      setConfirmDisconnect(false);
      setNotice("ChatGPT access revoked.");
    } catch {
      setError("Could not disconnect ChatGPT. Try again.");
    } finally {
      setDisconnecting(false);
    }
  }

  const button = "rounded-lg border border-white/15 px-3 py-2 text-sm font-medium transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#b99ae8] disabled:opacity-50";

  return (
    <section className="rounded-2xl border border-white/10 bg-[#100d19] p-5 text-[#f2ede3] sm:p-6">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/5 text-[#d8c7ff]">
          <MessageSquareText className="size-5" aria-hidden="true" />
        </div>
        <div className="flex-1">
          <h2 className="text-base font-semibold">ChatGPT</h2>
          <p className="mt-1 text-sm leading-6 text-white/65">Research prospects in ChatGPT and save sourced leads, briefs and email drafts to this workspace.</p>
        </div>
        {connections !== null && (
          <span className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs">
            {connections > 0 ? "Connected" : "Disconnected"}
          </span>
        )}
      </div>
      <label htmlFor="chatgpt-mcp-url" className="mt-5 block text-sm font-medium">MCP server URL</label>
      <div className="mt-2 flex items-center gap-2">
        <input
          id="chatgpt-mcp-url"
          value={serverUrl}
          readOnly
          onFocus={(event) => event.target.select()}
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/20 px-3 py-2 font-mono text-sm text-white/80"
        />
        <button type="button" className={button} disabled={!serverUrl} onClick={() => void copy()}>
          <span className="flex items-center gap-1.5">
            {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            {copied ? "Copied" : "Copy"}
          </span>
        </button>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <a className={button} href={CHATGPT_SETUP_PATH}>Setup guide</a>
        {connections !== null && connections > 0 && !confirmDisconnect && (
          <button type="button" className={button} onClick={() => setConfirmDisconnect(true)}>Disconnect</button>
        )}
      </div>
      {confirmDisconnect && (
        <div className="mt-4">
          <p className="mb-2 text-sm">Revoke all ChatGPT connections to this Meridian workspace?</p>
          <div className="flex gap-2">
            <button type="button" className={button} disabled={disconnecting} onClick={() => void disconnect()}>
              {disconnecting ? "Disconnecting…" : "Revoke access"}
            </button>
            <button type="button" className={button} disabled={disconnecting} onClick={() => setConfirmDisconnect(false)}>Cancel</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
      {notice && <p role="status" className="mt-3 text-sm text-white/75">{notice}</p>}
    </section>
  );
}
