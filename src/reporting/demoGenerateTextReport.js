import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { calculateDurations } from "../analytics/calculateDurations.js";
import { generateTextReport } from "./generateTextReport.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..", "..");
const samplePath = path.join(rootDir, "sample-data", "sample-speaker-events.csv");
const reportsDir = path.join(rootDir, "reports");
const reportPath = path.join(reportsDir, "sample-participation-report.txt");

const csv = fs.readFileSync(samplePath, "utf8");
const events = parseSpeakerEventsCsv(csv);
const durationResults = calculateDurations(events);
const report = generateTextReport(durationResults);

fs.mkdirSync(reportsDir, { recursive: true });
fs.writeFileSync(reportPath, report, "utf8");

console.log(`Report written to ${reportPath}`);

function parseSpeakerEventsCsv(csvText) {
  const rows = csvText.trim().split(/\r?\n/);
  const [headerLine, ...dataLines] = rows;
  const headers = headerLine.split(",");

  return dataLines.map((line) => {
    const values = line.split(",");
    const event = {};

    headers.forEach((header, index) => {
      event[header] = values[index];
    });

    return event;
  });
}
