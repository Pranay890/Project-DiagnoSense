"""Run the production UI tests against the local server. Requires Chrome and playwright-core."""

import os
import socket
import subprocess
import time
from pathlib import Path
from threading import Thread

import uvicorn

if __name__ == "__main__":
    root = Path(__file__).parent
    if not (root / "frontend/out/index.html").exists():
        raise RuntimeError("Run npm run build in frontend first")
    with socket.socket() as sock:
        os.environ["GOOGLE_API_KEY"] = ""
        sock.bind(("127.0.0.1", 0))
        server = uvicorn.Server(uvicorn.Config("api:app", log_level="warning"))
        thread = Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
        thread.start()
        try:
            for _ in range(200):
                if server.started:
                    break
                time.sleep(0.1)
            subprocess.run(
                ["node", "frontend/assistant-test.cjs", str(sock.getsockname()[1])],
                cwd=root,
                check=True,
                timeout=180,
            )
        finally:
            server.should_exit = True
            thread.join(12)
