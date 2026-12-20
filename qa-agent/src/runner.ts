import http from "node:http";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const PORT = 4200;

const reportPath = path.resolve(
  "qa-agent/evidence/playwright-report.json"
);
const defectReportPath = path.resolve(
  "qa-agent/evidence/defect-report.json"
);
const analysisPath = path.resolve(
  "qa-agent/evidence/ai-analysis.json"
);

let analyzing = false;
let running = false;

const server = http.createServer((req, res) => {
  const origin = req.headers.origin;

  if (
    origin === "http://localhost:5173" ||
    origin === "http://localhost:4010"
  ) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }

  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Content-Type", "application/json");

  function send(status: number, data: unknown) {
    res.writeHead(status);
    res.end(JSON.stringify(data));
  }

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  if (req.method === "GET" && req.url === "/api/qa/health") {
    return send(200, {
      status: "online",
      running
    });
  }
if (req.method === "GET" && req.url === "/api/qa/report") {
  if (running) {
    return send(409, {
      error: "Tests are currently running"
    });
  }

  if (!fs.existsSync(defectReportPath)) {
    return send(404, {
      error: "No test report available"
    });
  }

  return send(
    200,
    JSON.parse(fs.readFileSync(defectReportPath, "utf-8"))
  );
}
  if (req.method === "POST" && req.url === "/api/qa/run") {
    if (
      origin &&
      origin !== "http://localhost:5173" &&
      origin !== "http://localhost:4010"
    ) {
      return send(403, { error: "Origin not allowed" });
    }

    if (running) {
      return send(409, {
        error: "Tests are already running"
      });
    }

    running = true;
   const startedAt = new Date().toISOString();

    fs.mkdirSync(path.dirname(reportPath), {
      recursive: true
    });

    fs.rmSync(reportPath, { force: true });

    const playwrightCli = path.resolve(
      "node_modules/@playwright/test/cli.js"
    );

    const child = spawn(
      process.execPath,
      [
        playwrightCli,
        "test",
        "--reporter=json"
      ],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          PLAYWRIGHT_JSON_OUTPUT_FILE: reportPath
        }
      }
    );

    let output = "";

    child.stdout.on("data", (data) => {
      output += data.toString();
      console.log(data.toString());
    });

    child.stderr.on("data", (data) => {
      output += data.toString();
      console.error(data.toString());
    });

    child.on("error", (error) => {
      running = false;

      if (!res.writableEnded) {
        send(500, { error: error.message });
      }
    });

 child.on("close", (code) => {
  try {
    if (res.writableEnded) return;

    if (!fs.existsSync(reportPath)) {
      return send(500, {
        error: "Playwright report was not generated",
        exitCode: code,
        output
      });
    }

    execFileSync(
      process.execPath,
      [
        path.resolve("node_modules/tsx/dist/cli.mjs"),
        "qa-agent/src/generate-report.ts"
      ],
      {
        cwd: process.cwd(),
        stdio: "inherit"
      }
    );

    send(200, {
      status: code === 0 ? "completed" : "failed",
      exitCode: code,
      startedAt,
      completedAt: new Date().toISOString(),
      reportAvailable: fs.existsSync(defectReportPath),
      output
    });

  } catch (error) {
    send(500, {
      error: error instanceof Error
        ? error.message
        : "Report generation failed"
    });
  } finally {
    running = false;
  }
});

    return;
  }

if (
  req.method === "POST" &&
  req.url === "/api/qa/analyze"
) {
  if (running || analyzing) {
    return send(409, {
      error: "Another QA operation is currently running"
    });
  }

  if (!fs.existsSync(defectReportPath)) {
    return send(404, {
      error: "Run QA tests before requesting AI analysis"
    });
  }

  analyzing = true;

  fs.rmSync(analysisPath, { force: true });

  const child = spawn(
    process.execPath,
    [
      path.resolve("node_modules/tsx/dist/cli.mjs"),
      "qa-agent/src/analysis-agent.ts"
    ],
    {
      cwd: process.cwd(),
      env: process.env
    }
  );

  child.stdout.on("data", data => {
    console.log(data.toString());
  });

  child.stderr.on("data", data => {
    console.error(data.toString());
  });

  child.on("error", error => {
    analyzing = false;

    if (!res.writableEnded) {
      send(500, { error: error.message });
    }
  });

  child.on("close", code => {
    analyzing = false;

    if (res.writableEnded) return;

    if (code !== 0 || !fs.existsSync(analysisPath)) {
      return send(500, {
        error: "Gemini analysis failed. Check runner logs."
      });
    }

    try {
      const analysis = JSON.parse(
        fs.readFileSync(analysisPath, "utf-8")
      );

      return send(200, analysis);

    } catch {
      return send(500, {
        error: "Unable to read AI analysis"
      });
    }
  });

  return;
}

  send(404, { error: "Endpoint not found" });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`QA Runner running at http://localhost:${PORT}`);
});