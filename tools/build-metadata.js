const { execFileSync } = require("node:child_process");

function readCommitTimestamp(root) {
  const configuredTimestamp = process.env.SOURCE_DATE_EPOCH;
  if (configuredTimestamp !== undefined) {
    if (!/^\d+$/.test(configuredTimestamp)) {
      throw new Error("SOURCE_DATE_EPOCH must be an integer number of seconds");
    }
    return Number(configuredTimestamp);
  }

  const timestamp = execFileSync(
    "git",
    ["show", "-s", "--format=%ct", "HEAD"],
    { cwd: root, encoding: "utf8" },
  ).trim();
  if (!/^\d+$/.test(timestamp)) {
    throw new Error("Unable to read the current Git commit timestamp");
  }
  return Number(timestamp);
}

function dateParts(timestamp) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .formatToParts(new Date(timestamp * 1000))
    .reduce((result, part) => {
      result[part.type] = part.value;
      return result;
    }, {});
}

function formatUpdatedTime(timestamp, separator = ".") {
  const parts = dateParts(timestamp);
  return [parts.year, parts.month, parts.day].join(separator);
}

module.exports = { formatUpdatedTime, readCommitTimestamp };
