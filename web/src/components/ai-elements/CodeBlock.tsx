"use client";

import { useEffect, useState } from "react";
import type { BundledLanguage, ThemedToken } from "shiki";

type CodeBlockProps = {
  code: string;
  language?: string;
  compact?: boolean;
};

const LANG_ALIASES: Record<string, BundledLanguage> = {
  js: "javascript",
  javascript: "javascript",
  ts: "typescript",
  typescript: "typescript",
  tsx: "tsx",
  jsx: "jsx",
  py: "python",
  python: "python",
  cpp: "cpp",
  "c++": "cpp",
  cc: "cpp",
  ino: "cpp",
  arduino: "cpp",
  c: "c",
  java: "java",
  sql: "sql",
  sh: "bash",
  bash: "bash",
  shell: "bash",
  zsh: "bash",
  powershell: "powershell",
  ps1: "powershell",
  json: "json",
  html: "html",
  xml: "xml",
  css: "css",
  scss: "scss",
  md: "markdown",
  markdown: "markdown",
  yaml: "yaml",
  yml: "yaml",
  go: "go",
  rs: "rust",
  rust: "rust",
  php: "php",
  dart: "dart",
  kotlin: "kotlin",
  kt: "kotlin",
  swift: "swift",
  dockerfile: "dockerfile",
  docker: "dockerfile",
};

type TokenLine = ThemedToken[];

let highlighterPromise: ReturnType<
  typeof import("shiki")["createHighlighter"]
> | null = null;
const loadedLangs = new Set<string>();

async function highlightCodeTokens(
  code: string,
  lang: BundledLanguage,
  isDark: boolean
): Promise<TokenLine[] | null> {
  try {
    const shiki = await import("shiki");
    if (!highlighterPromise) {
      highlighterPromise = shiki.createHighlighter({
        themes: ["github-light", "github-dark-dimmed"],
        langs: [],
      });
    }
    const highlighter = await highlighterPromise;
    if (!loadedLangs.has(lang)) {
      await highlighter.loadLanguage(lang);
      loadedLangs.add(lang);
    }
    const result = highlighter.codeToTokens(code, {
      lang,
      theme: isDark ? "github-dark-dimmed" : "github-light",
    });
    return result.tokens;
  } catch {
    return null;
  }
}

export default function CodeBlock({
  code,
  language,
  compact = false,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [tokens, setTokens] = useState<TokenLine[] | null>(null);
  const [isDark, setIsDark] = useState(false);

  const normalizedLang = (language ?? "").trim().toLowerCase();
  const shikiLang = LANG_ALIASES[normalizedLang] ?? null;
  const displayLang = normalizedLang || "code";

  // Watch UniMe light/dark theme attribute on <html>
  useEffect(() => {
    const readTheme = () =>
      setIsDark(document.documentElement.dataset.theme === "dark");
    readTheme();

    const observer = new MutationObserver(readTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!shikiLang || !code) {
      setTokens(null);
      return;
    }

    let cancelled = false;
    void highlightCodeTokens(code, shikiLang, isDark).then((res) => {
      if (!cancelled) setTokens(res);
    });

    return () => {
      cancelled = true;
    };
  }, [code, shikiLang, isDark]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className={`aie-code${compact ? " aie-code--compact" : ""}`}>
      <div className="aie-code__header">
        <span className="aie-code__lang">{displayLang}</span>
        <button
          type="button"
          className="aie-code__copy"
          onClick={() => void handleCopy()}
          aria-label="Copy code"
        >
          {copied ? (
            <>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="m5 13 4 4L19 7"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Copied</span>
            </>
          ) : (
            <>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="1.7" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="1.7" />
              </svg>
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      <pre className="aie-code__pre">
        <code>
          {tokens
            ? tokens.map((line, lineIdx) => (
                <span key={lineIdx} className="aie-code__line">
                  {line.length === 0 ? "\n" : (
                    <>
                      {line.map((tok, tokIdx) => (
                        <span
                          key={tokIdx}
                          style={tok.color ? { color: tok.color } : undefined}
                        >
                          {tok.content}
                        </span>
                      ))}
                      {lineIdx < tokens.length - 1 ? "\n" : ""}
                    </>
                  )}
                </span>
              ))
            : code}
        </code>
      </pre>
    </div>
  );
}
