# lol-unfriend-all

> Nuke your entire League of Legends friend list in seconds - no dependencies, pure Node.js.

Uses the **LCU (League Client Update) API**, the local REST server the LoL client exposes on your own machine while running. Everything happens locally; no data ever leaves your computer.

---

## Requirements

- [Node.js](https://nodejs.org/) (any modern version)
- League of Legends client **open and fully logged in**

---

## Usage

```bash
git clone https://github.com/YOUR_USERNAME/lol-unfriend-all.git
cd lol-unfriend-all
node index.js
```

The script will:

1. Auto-detect the LoL `lockfile` (contains the local auth token + port)
2. Fetch your full friend list
3. Ask for confirmation
4. Delete every friend one by one

### Custom lockfile path

If the script can't find your installation automatically, pass the path as an argument:

```bash
node index.js /path/to/your/lockfile
```

**Default lockfile locations:**

| OS             | Path                                                                      |
| -------------- | ------------------------------------------------------------------------- |
| Windows        | `C:\Riot Games\League of Legends\lockfile`                                |
| macOS          | `/Applications/League of Legends.app/Contents/LoL/lockfile`               |
| Linux (Lutris) | `~/Games/league-of-legends/drive_c/Riot Games/League of Legends/lockfile` |

---

## How it works

While the LoL client is running, it hosts a local HTTPS server on `127.0.0.1`.
The `lockfile` in the install directory contains the random port and password generated at startup.

```
LeagueClient:12345:54321:some-random-password:https
                   ^^^^^ ^^^^^^^^^^^^^^^^^^^^^
                   port  password
```

This script:

1. Reads and parses the lockfile
2. Authenticates using HTTP Basic Auth (`riot:<password>` base64-encoded)
3. Calls `GET /lol-chat/v1/friends` to retrieve the full friend list
4. Calls `DELETE /lol-chat/v1/friends/{id}` for each friend

---

## ⚠️ Warning

**This action is irreversible.** Deleted friends will need to send you a new friend request. The script asks for confirmation before doing anything.

---

## License

[MIT](LICENSE)
