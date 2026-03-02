const fs = require("fs");
const path = require("path");
const https = require("https");

function getLockfilePath() {
  const platform = process.platform;

  const candidates = {
    win32: [
      "C:\\Riot Games\\League of Legends\\lockfile",
      path.join(
        process.env.LOCALAPPDATA || "",
        "Riot Games\\League of Legends\\lockfile",
      ),
    ],
    darwin: [
      "/Applications/League of Legends.app/Contents/LoL/lockfile",
      path.join(
        process.env.HOME || "",
        "Applications/League of Legends.app/Contents/LoL/lockfile",
      ),
    ],
    linux: [
      path.join(
        process.env.HOME || "",
        "Games/league-of-legends/drive_c/Riot Games/League of Legends/lockfile",
      ),
    ],
  };

  const paths = candidates[platform] || [];
  for (const p of paths) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

//  Parse lockfile -> { port, password }
function parseLockfile(lockfilePath) {
  const content = fs.readFileSync(lockfilePath, "utf8");
  // Format: name:pid:port:password:protocol
  const [, , port, password] = content.split(":");
  return { port: parseInt(port), password };
}

//  Make an LCU request
function lcuRequest(port, password, method, endpoint) {
  return new Promise((resolve, reject) => {
    const auth = Buffer.from(`riot:${password}`).toString("base64");
    const options = {
      hostname: "127.0.0.1",
      port,
      path: endpoint,
      method,
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      rejectUnauthorized: false, // LCU uses a self-signed cert
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          resolve({
            status: res.statusCode,
            body: data ? JSON.parse(data) : null,
          });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });

    req.on("error", reject);
    req.end();
  });
}

//  Main
async function main() {
  console.log("🎮  LoL Friend-List Nuker\n");

  // 1. Find lockfile
  const lockfilePath = getLockfilePath();
  if (!lockfilePath) {
    console.error(
      "❌  Lockfile not found. Make sure League of Legends is running.\n" +
        "    You can also pass a custom path as the first argument:\n" +
        "    node index.js /path/to/lockfile",
    );
    process.exit(1);
  }

  console.log(`✅  Found lockfile: ${lockfilePath}`);
  const { port, password } = parseLockfile(lockfilePath);
  console.log(`🔑  LCU port: ${port}\n`);

  // 2. Fetch friend list
  console.log("📋  Fetching friend list...");
  const { status, body: friends } = await lcuRequest(
    port,
    password,
    "GET",
    "/lol-chat/v1/friends",
  );

  if (status !== 200 || !Array.isArray(friends)) {
    console.error(
      `❌  Failed to fetch friends (HTTP ${status}). Is the client fully loaded?`,
    );
    process.exit(1);
  }

  console.log(`👥  Found ${friends.length} friend(s).\n`);

  if (friends.length === 0) {
    console.log("✨  Your friend list is already empty!");
    return;
  }

  // 3. Confirm
  const readline = require("readline");
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  await new Promise((resolve) => {
    rl.question(
      `⚠️   This will permanently delete ALL ${friends.length} friends. Type "yes" to confirm: `,
      (answer) => {
        rl.close();
        if (answer.trim().toLowerCase() !== "yes") {
          console.log("👋  Aborted.");
          process.exit(0);
        }
        resolve();
      },
    );
  });

  // 4. Delete each friend
  console.log("\n🗑️   Deleting friends...\n");
  let deleted = 0;
  let failed = 0;

  for (const friend of friends) {
    const { status: delStatus } = await lcuRequest(
      port,
      password,
      "DELETE",
      `/lol-chat/v1/friends/${encodeURIComponent(friend.id)}`,
    );

    if (delStatus === 204 || delStatus === 200) {
      console.log(`  ✅  Deleted: ${friend.name} (${friend.id})`);
      deleted++;
    } else {
      console.log(`  ❌  Failed to delete: ${friend.name} (HTTP ${delStatus})`);
      failed++;
    }

    // Adding delay
    await new Promise((r) => setTimeout(r, 100));
  }

  console.log(`\n🎉  Done! Deleted ${deleted} friend(s). Failed: ${failed}.`);
}

main().catch((err) => {
  console.error("💥  Unexpected error:", err.message);
  process.exit(1);
});
