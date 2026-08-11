import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { calculateDurations } from "./calculateDurations.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const samplePath = path.join(
  __dirname,
  "..",
  "..",
  "sample-data",
  "sample-speaker-events.csv",
);

const csv = fs.readFileSync(samplePath, "utf8");
const events = parseSpeakerEventsCsv(csv);
const report = calculateDurations(events);

console.log("SpeakBalance sample duration report");
console.log(`Total analysed time: ${report.totalSeconds} seconds`);
console.table(report.speakers);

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
