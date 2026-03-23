"use client";

import { useState } from "react";
import { MarkdownRenderer } from "./MarkdownRenderer";

/* eslint-disable @typescript-eslint/no-explicit-any */

interface AgentStep {
  stepNumber: number;
  type: string;
  instruction: string;
  result: any;
  success: boolean;
}

interface BrowserResult {
  type: "navigate" | "act" | "extract" | "observe" | "screenshot" | "agent";
  message?: string;
  title?: string;
  url?: string;
  pageTitle?: string;
  pageUrl?: string;
  data?: any;
  actions?: { selector: string; description: string; method?: string; arguments?: string[] }[];
  count?: number;
  screenshot?: string;
  summary?: string;
  steps?: AgentStep[];
  totalSteps?: number;
  success?: boolean;
  action?: any;
}

export function BrowserResultDisplay({ result }: { result: BrowserResult }) {
  const [showSteps, setShowSteps] = useState(false);
  const [showActions, setShowActions] = useState(false);

  return (
    <div className="space-y-3">
      {/* Result Type Badge */}
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1 text-[9px] uppercase tracking-widest text-emerald-300/70 bg-emerald-400/10 px-2 py-0.5 rounded">
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          Browser {result.type}
        </span>
        {result.type === "agent" && result.totalSteps && (
          <span className="text-[9px] text-white/40 tracking-wider">
            {result.steps?.filter((s) => s.success).length}/{result.totalSteps} steps completed
          </span>
        )}
      </div>

      {/* Navigation Result */}
      {result.type === "navigate" && (
        <div className="bg-white/5 rounded-lg p-3 border border-white/10">
          <div className="flex items-center gap-2 mb-1">
            <svg className="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
            <span className="text-white/90 text-sm font-medium">{result.title || result.pageTitle}</span>
          </div>
          <a
            href={result.url || result.pageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-400/70 text-xs hover:text-blue-300 transition-colors truncate block"
          >
            {result.url || result.pageUrl}
          </a>
        </div>
      )}

      {/* Act Result */}
      {result.type === "act" && (
        <div className="bg-white/5 rounded-lg p-3 border border-white/10">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${result.success !== false ? "bg-emerald-400" : "bg-red-400"}`} />
            <span className="text-white/80 text-sm">{result.message}</span>
          </div>
          {result.pageTitle && (
            <p className="text-white/40 text-xs mt-1">Page: {result.pageTitle}</p>
          )}
        </div>
      )}

      {/* Extract Result */}
      {result.type === "extract" && (
        <div className="bg-white/5 rounded-lg p-3 border border-white/10">
          <p className="text-white/50 text-[10px] uppercase tracking-widest mb-2">Extracted Data</p>
          <div className="bg-black/30 rounded p-3 overflow-auto max-h-64">
            <pre className="text-emerald-300/80 text-xs whitespace-pre-wrap">
              {typeof result.data === "string"
                ? result.data
                : JSON.stringify(result.data, null, 2)}
            </pre>
          </div>
        </div>
      )}

      {/* Observe Result */}
      {result.type === "observe" && result.actions && (
        <div className="bg-white/5 rounded-lg p-3 border border-white/10">
          <button
            onClick={() => setShowActions(!showActions)}
            className="flex items-center gap-2 w-full text-left"
          >
            <svg className="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            <span className="text-white/80 text-sm">
              Found {result.count} actionable elements
            </span>
            <svg
              className={`w-3 h-3 text-white/40 ml-auto transition-transform ${showActions ? "rotate-180" : ""}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {showActions && (
            <div className="mt-3 space-y-2 max-h-64 overflow-y-auto">
              {result.actions.map((action, idx) => (
                <div
                  key={idx}
                  className="bg-black/20 rounded p-2 border border-white/5"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-bold text-amber-400 bg-amber-400/20 px-1.5 py-0.5 rounded uppercase">
                      {action.method || "interact"}
                    </span>
                    <span className="text-white/70 text-xs">{action.description}</span>
                  </div>
                  <p className="text-white/30 text-[10px] mt-1 font-mono truncate">
                    {action.selector}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Screenshot */}
      {result.screenshot && (
        <div className="bg-white/5 rounded-lg p-3 border border-white/10">
          <p className="text-white/50 text-[10px] uppercase tracking-widest mb-2">
            Browser Screenshot
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={result.screenshot}
            alt="Browser screenshot"
            className="w-full rounded border border-white/10"
          />
        </div>
      )}

      {/* Agent Result */}
      {result.type === "agent" && (
        <div className="space-y-3">
          {/* Summary */}
          {result.summary && (
            <div className="bg-white/5 rounded-lg p-3 border border-white/10">
              <MarkdownRenderer content={result.summary} />
            </div>
          )}

          {/* Steps */}
          {result.steps && result.steps.length > 0 && (
            <div className="bg-white/5 rounded-lg p-3 border border-white/10">
              <button
                onClick={() => setShowSteps(!showSteps)}
                className="flex items-center gap-2 w-full text-left"
              >
                <svg className="w-4 h-4 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                </svg>
                <span className="text-white/80 text-sm">Execution Steps ({result.steps.length})</span>
                <svg
                  className={`w-3 h-3 text-white/40 ml-auto transition-transform ${showSteps ? "rotate-180" : ""}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {showSteps && (
                <div className="mt-3 space-y-2">
                  {result.steps.map((step, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 bg-black/20 rounded p-2 border border-white/5"
                    >
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold flex-shrink-0 mt-0.5 ${
                          step.success
                            ? "bg-emerald-400/20 text-emerald-400"
                            : "bg-red-400/20 text-red-400"
                        }`}
                      >
                        {step.stepNumber}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] font-bold text-indigo-400 bg-indigo-400/20 px-1.5 py-0.5 rounded uppercase">
                            {step.type}
                          </span>
                          <span className="text-white/70 text-xs truncate">
                            {step.instruction}
                          </span>
                        </div>
                        {step.result && typeof step.result === "string" && (
                          <p className="text-white/40 text-[10px] mt-1">{step.result}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Page info */}
          {result.pageTitle && (
            <div className="flex items-center gap-2 text-xs text-white/40">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
              <span className="truncate">
                Final page: {result.pageTitle} ({result.pageUrl})
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function BrowserLoadingIndicator({ action }: { action: string }) {
  return (
    <div className="flex items-center gap-3 p-3 bg-emerald-500/5 border border-emerald-400/20 rounded-lg">
      <div className="relative w-5 h-5">
        <div className="absolute inset-0 border-2 border-emerald-400/30 rounded-full" />
        <div className="absolute inset-0 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
      </div>
      <div>
        <p className="text-emerald-300/80 text-sm">
          {action === "agent"
            ? "AI Agent executing browser automation..."
            : action === "navigate"
            ? "Navigating to page..."
            : action === "act"
            ? "Performing browser action..."
            : action === "extract"
            ? "Extracting data from page..."
            : action === "observe"
            ? "Analyzing page elements..."
            : "Processing browser command..."}
        </p>
        <p className="text-emerald-300/40 text-[10px] mt-0.5 uppercase tracking-widest">
          Stagehand Browser Automation
        </p>
      </div>
    </div>
  );
}
