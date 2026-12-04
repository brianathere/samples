# Polyglot IPC Services

This sample runs three independent, long-lived service processes in different languages and composes their work through inter-process communication (IPC):

| Service | Language | Operation | IPC channel |
| --- | --- | --- | --- |
| Trim | Node.js | Removes leading and trailing whitespace | `run/trim.sock` |
| Uppercase | Go | Converts text to uppercase | `run/uppercase.sock` |
| Lowercase | C | Converts text to lowercase | `run/lowercase.sock` |

The three services start once and remain running while the Node.js orchestrator is running. The orchestrator supervises their process lifecycle, exposes an HTTP endpoint, and sends each transformation as a message over a Unix domain socket:

```text
HTTP client
    │ GET /transform?text=...
    ▼
Node.js orchestrator (:60018)
    ├── IPC socket → Node.js trim service
    ├── IPC socket → Go uppercase service
    └── IPC socket → C lowercase service
```

Each service is a long-running process and can handle repeated transformation requests without restarting. A request and response are UTF-8 text lines, with a newline delimiting each message; each request uses a new local socket connection. The pipeline reports each intermediate value in its JSON response. The orchestrator starts the three services and stops them when it exits.

## Prerequisites

- Go with cgo enabled
- A C compiler (`cc`)
- Node.js 18 or newer
- npm
- A Unix-like operating system with Unix domain socket support

## Run

From this directory:

```sh
npm start
```

This compiles Go and C executables into `bin/`, starts the three persistent services, then starts the HTTP orchestrator on `http://127.0.0.1:60018`. The `.exe` suffix follows this repository's binary naming convention; the files are native Unix executables.

In another terminal, call the pipeline:

```sh
curl 'http://127.0.0.1:60018/transform?text=%20%20HeLLo%20WoRLD%20%20'
```

The response includes `original`, `trimmed`, `uppercased`, and `lowercased` fields. Stop the stack with Ctrl+C in the server terminal.

## Port and IPC Endpoints

| Endpoint | Address | Purpose |
| --- | --- | --- |
| HTTP orchestrator | `127.0.0.1:60018` | Accepts `/transform` requests |
| Node.js trim service | `run/trim.sock` | Local Unix domain socket |
| Go uppercase service | `run/uppercase.sock` | Local Unix domain socket |
| C lowercase service | `run/lowercase.sock` | Local Unix domain socket |

Only the orchestrator uses a TCP port. The three internal service sockets are local filesystem endpoints and are removed during normal shutdown.

## Stop Services

Press Ctrl+C in the terminal running `npm start`, or send SIGTERM to the orchestrator process. It stops accepting HTTP requests, sends SIGTERM to each service, waits for them to exit, and removes the socket files. Each service prints a stopping message during teardown.

## Build and Test

```sh
npm run build
npm test
```

The integration test builds the native services, starts the orchestrator and its long-running services, then checks the full transformation pipeline across multiple HTTP requests.

## Glossary

- **IPC:** Inter-process communication; mechanisms that let separate processes exchange data.
- **Unix domain socket:** A local IPC endpoint addressed by a filesystem path rather than an IP address and port.
- **Orchestrator:** A service that coordinates other services to complete one request.
- **Newline-delimited protocol:** A message format where each request and response ends with a newline character.
