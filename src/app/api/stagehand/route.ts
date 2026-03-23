import { Stagehand } from "@browserbasehq/stagehand";
import { NextRequest } from "next/server";
import Groq from "groq-sdk";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

interface StagehandRequest {
  action: "navigate" | "act" | "extract" | "observe" | "agent" | "screenshot";
  url?: string;
  instruction?: string;
  currentUrl?: string;
}

interface AgentStep {
  type: "navigate" | "act" | "extract" | "observe";
  instruction: string;
  url?: string;
}

async function planAgentSteps(userInstruction: string, currentUrl?: string): Promise<AgentStep[]> {
  const systemPrompt = `You are a browser automation planner. Given a user's request, break it down into sequential browser automation steps.

Each step must be one of:
- navigate: Go to a URL (requires "url" field)
- act: Perform an action like clicking, typing, scrolling (requires "instruction" field with natural language)
- extract: Extract data from the current page (requires "instruction" field describing what to extract)
- observe: Discover available actions/elements on the page (requires "instruction" field)

IMPORTANT RULES:
- Always start with a "navigate" step if a URL is needed and not already on the right page
- Use "act" for clicking buttons, filling forms, scrolling, etc.
- Use "extract" for getting data from pages
- Use "observe" to discover what's available on a page
- Keep instructions clear and specific
- Return a JSON array of steps

Current page URL: ${currentUrl || "none (no page loaded)"}

Respond ONLY with a valid JSON array of steps, no other text.

Example response:
[
  {"type": "navigate", "url": "https://example.com", "instruction": "Navigate to example.com"},
  {"type": "act", "instruction": "Click on the search input field"},
  {"type": "act", "instruction": "Type 'AI news' into the search field"},
  {"type": "act", "instruction": "Click the search button"},
  {"type": "extract", "instruction": "Extract the titles and URLs of all search results"}
]`;

  const response = await groq.chat.completions.create({
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userInstruction },
    ],
    model: "llama-3.3-70b-versatile",
    temperature: 0.3,
    max_tokens: 2048,
  });

  const content = response.choices[0]?.message?.content || "[]";

  try {
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]) as AgentStep[];
    }
    return JSON.parse(content) as AgentStep[];
  } catch {
    return [{ type: "act" as const, instruction: userInstruction }];
  }
}

async function summarizeResults(
  instruction: string,
  steps: { step: string; result: string }[]
): Promise<string> {
  const stepsText = steps
    .map((s, i) => `Step ${i + 1}: ${s.step}\nResult: ${s.result}`)
    .join("\n\n");

  const response = await groq.chat.completions.create({
    messages: [
      {
        role: "system",
        content:
          "You are a helpful assistant that summarizes browser automation results. Provide a clear, concise summary of what was accomplished. Use markdown formatting.",
      },
      {
        role: "user",
        content: `Original request: "${instruction}"\n\nExecution steps and results:\n${stepsText}\n\nPlease summarize what was accomplished.`,
      },
    ],
    model: "llama-3.3-70b-versatile",
    temperature: 0.5,
    max_tokens: 2048,
  });

  return response.choices[0]?.message?.content || "Task completed.";
}

export async function POST(request: NextRequest) {
  let stagehand: Stagehand | null = null;

  try {
    const body = (await request.json()) as StagehandRequest;
    const { action, url, instruction, currentUrl } = body;

    if (!action) {
      return new Response(
        JSON.stringify({ success: false, error: "Action is required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Initialize Stagehand with LOCAL headless browser
    stagehand = new Stagehand({
      env: "LOCAL",
      localBrowserLaunchOptions: {
        headless: true,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-gpu",
        ],
      },
      model: {
        modelName: "openai/llama-3.3-70b-versatile",
        apiKey: process.env.GROQ_API_KEY,
        baseURL: "https://api.groq.com/openai/v1",
      },
      verbose: 0,
    });

    await stagehand.init();
    const page = stagehand.context.pages()[0];

    // Navigate to current URL if provided (restore context)
    if (currentUrl && action !== "navigate") {
      await page.goto(currentUrl, { waitUntil: "domcontentloaded", timeoutMs: 15000 });
    }

    let result: unknown;

    switch (action) {
      case "navigate": {
        if (!url) {
          return new Response(
            JSON.stringify({ success: false, error: "URL is required for navigate action" }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        const targetUrl = url.startsWith("http") ? url : `https://${url}`;
        await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeoutMs: 15000 });
        const title = await page.title();
        const finalUrl = page.url();
        result = {
          type: "navigate",
          title,
          url: finalUrl,
          message: `Successfully navigated to "${title}" (${finalUrl})`,
        };
        break;
      }

      case "act": {
        if (!instruction) {
          return new Response(
            JSON.stringify({ success: false, error: "Instruction is required for act action" }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        const actResult = await stagehand.act(instruction);
        const afterTitle = await page.title();
        const afterUrl = page.url();
        result = {
          type: "act",
          success: actResult.success,
          message: actResult.message || `Action performed: "${instruction}"`,
          actions: actResult.actions,
          pageTitle: afterTitle,
          pageUrl: afterUrl,
        };
        break;
      }

      case "extract": {
        if (!instruction) {
          return new Response(
            JSON.stringify({ success: false, error: "Instruction is required for extract action" }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        const extractResult = await stagehand.extract(instruction);
        result = {
          type: "extract",
          data: extractResult,
          message: `Data extracted: "${instruction}"`,
        };
        break;
      }

      case "observe": {
        if (!instruction) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "Instruction is required for observe action",
            }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        const observeResult = await stagehand.observe(instruction);
        result = {
          type: "observe",
          actions: observeResult,
          count: observeResult.length,
          message: `Found ${observeResult.length} actionable elements`,
        };
        break;
      }

      case "screenshot": {
        const screenshotBuffer = await page.screenshot({ type: "png", fullPage: false });
        const screenshotBase64 = Buffer.from(screenshotBuffer).toString("base64");
        result = {
          type: "screenshot",
          screenshot: `data:image/png;base64,${screenshotBase64}`,
          message: "Screenshot captured",
        };
        break;
      }

      case "agent": {
        if (!instruction) {
          return new Response(
            JSON.stringify({ success: false, error: "Instruction is required for agent action" }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }

        // Plan steps using Groq
        const steps = await planAgentSteps(instruction, currentUrl);
        const stepResults: { step: string; result: string }[] = [];
        const executedSteps: {
          stepNumber: number;
          type: string;
          instruction: string;
          result: unknown;
          success: boolean;
        }[] = [];

        for (let i = 0; i < steps.length; i++) {
          const step = steps[i];
          try {
            let stepResult: unknown;

            switch (step.type) {
              case "navigate": {
                const navUrl = (step.url || "").startsWith("http")
                  ? step.url!
                  : `https://${step.url}`;
                await page.goto(navUrl, {
                  waitUntil: "domcontentloaded",
                  timeoutMs: 15000,
                });
                const navTitle = await page.title();
                stepResult = { title: navTitle, url: page.url() };
                stepResults.push({
                  step: `Navigate to ${step.url}`,
                  result: `Loaded "${navTitle}" at ${page.url()}`,
                });
                break;
              }
              case "act": {
                const actRes = await stagehand.act(step.instruction);
                stepResult = actRes;
                stepResults.push({
                  step: `Action: ${step.instruction}`,
                  result: actRes.message || "Action completed",
                });
                break;
              }
              case "extract": {
                const extRes = await stagehand.extract(step.instruction);
                stepResult = extRes;
                stepResults.push({
                  step: `Extract: ${step.instruction}`,
                  result: JSON.stringify(extRes),
                });
                break;
              }
              case "observe": {
                const obsRes = await stagehand.observe(step.instruction);
                stepResult = obsRes;
                stepResults.push({
                  step: `Observe: ${step.instruction}`,
                  result: `Found ${obsRes.length} elements`,
                });
                break;
              }
            }

            executedSteps.push({
              stepNumber: i + 1,
              type: step.type,
              instruction: step.instruction,
              result: stepResult,
              success: true,
            });
          } catch (stepError) {
            const errMsg =
              stepError instanceof Error ? stepError.message : "Unknown error";
            executedSteps.push({
              stepNumber: i + 1,
              type: step.type,
              instruction: step.instruction,
              result: errMsg,
              success: false,
            });
            stepResults.push({
              step: `${step.type}: ${step.instruction}`,
              result: `Error: ${errMsg}`,
            });
          }
        }

        // Take final screenshot
        let finalScreenshot: string | undefined;
        try {
          const ssBuffer = await page.screenshot({ type: "png", fullPage: false });
          finalScreenshot = `data:image/png;base64,${Buffer.from(ssBuffer).toString("base64")}`;
        } catch {
          // Skip screenshot on error
        }

        // Summarize results with Groq
        const summary = await summarizeResults(instruction, stepResults);
        const finalTitle = await page.title();
        const finalUrl = page.url();

        result = {
          type: "agent",
          summary,
          steps: executedSteps,
          totalSteps: steps.length,
          pageTitle: finalTitle,
          pageUrl: finalUrl,
          screenshot: finalScreenshot,
          message: `Completed ${executedSteps.length}/${steps.length} steps`,
        };
        break;
      }

      default:
        return new Response(
          JSON.stringify({ success: false, error: `Unknown action: ${action}` }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
    }

    await stagehand.close();
    stagehand = null;

    return new Response(JSON.stringify({ success: true, result }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Stagehand API error:", error);
    if (stagehand) {
      try {
        await stagehand.close();
      } catch {
        // Ignore close errors
      }
    }
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "An error occurred",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
