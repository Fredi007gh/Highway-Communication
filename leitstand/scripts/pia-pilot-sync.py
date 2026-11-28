"""Send one authenticated request to the private Pia pilot journal."""

import argparse
import json
import sys
import termios
import urllib.error
import urllib.parse
import urllib.request
import uuid


SITE = "https://schweighofer-ceo-leitstand.m-schweighofer.chatgpt.site"
ENDPOINT = "/api/pia-pilot-sync"
MAX_INPUT = 65536
MAX_RESPONSE = 2 * 1024 * 1024


class NoRedirects(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def private_input():
    if not sys.stdin.isatty():
        raise ValueError("A private terminal is required.")
    saved = termios.tcgetattr(sys.stdin)
    hidden = termios.tcgetattr(sys.stdin)
    hidden[3] &= ~(termios.ECHO | termios.ECHONL | termios.ICANON)
    hidden[6][termios.VMIN] = 1
    hidden[6][termios.VTIME] = 0
    termios.tcsetattr(sys.stdin, termios.TCSANOW, hidden)
    try:
        print("Ready for Pia pilot JSON on hidden stdin", flush=True)
        raw = sys.stdin.buffer.readline(MAX_INPUT + 1)
        if len(raw) > MAX_INPUT or not raw.endswith(b"\n"):
            raise ValueError("The input must be one complete JSON line.")
        return json.loads(raw)
    finally:
        termios.tcsetattr(sys.stdin, termios.TCSANOW, saved)


def make_request(method, config):
    if not isinstance(config, dict) or config.get("url") not in (SITE, SITE + "/"):
        raise ValueError("Incorrect Site origin.")
    if set(config) - {"url", "service", "query", "body"}:
        raise ValueError("Unexpected request option.")
    token = config.get("service")
    if not isinstance(token, str) or not token.isascii() or not token or any(
        ord(c) < 33 or ord(c) > 126 for c in token
    ):
        raise ValueError("Invalid authorization.")
    url = SITE + ENDPOINT
    payload = None
    headers = {"Accept": "application/json", "OAI-Sites-Authorization": "Bearer " + token}
    if method == "get":
        query = config.get("query", {})
        if "body" in config or not isinstance(query, dict) or not set(query) <= {"recordId", "after"} or len(query) > 1:
            raise ValueError("Invalid GET request.")
        for value in query.values():
            if not isinstance(value, str) or str(uuid.UUID(value)) != value.lower():
                raise ValueError("Invalid record ID.")
        if query:
            url += "?" + urllib.parse.urlencode(query)
    else:
        body = config.get("body")
        if "query" in config or not isinstance(body, dict) or body.get("action") not in {
            "reserve", "created", "uncertain", "observe", "feedback", "completion"
        }:
            raise ValueError("Invalid POST command.")
        payload = json.dumps(body, ensure_ascii=False, allow_nan=False).encode("utf-8")
        if token.encode("ascii") in payload:
            raise ValueError("Authorization in payload.")
        headers["Content-Type"] = "application/json"
    return urllib.request.Request(url, data=payload, method=method.upper(), headers=headers)


def run(method):
    config = private_input()
    request = make_request(method, config)
    opener = urllib.request.build_opener(NoRedirects())
    with opener.open(request, timeout=35) as response:
        if response.status != 200 or response.headers.get_content_type() != "application/json":
            raise ValueError("Unexpected response.")
        raw = response.read(MAX_RESPONSE + 1)
        if len(raw) > MAX_RESPONSE or config["service"].encode("ascii") in raw:
            raise ValueError("Unexpected response content.")
        data = json.loads(raw)
        if not isinstance(data, dict) or not ("pilot" in data or "pilots" in data):
            raise ValueError("Unexpected response shape.")
        print(json.dumps({"status": response.status, "result": data}, ensure_ascii=True))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("method", choices=("get", "post"))
    try:
        run(parser.parse_args().method)
    except urllib.error.HTTPError as error:
        # Responses to auth failures or redirects may contain private URLs.
        print(json.dumps({"error": "http", "status": error.code}))
        sys.exit(1)
    except (ValueError, OSError, EOFError):
        print(json.dumps({"error": "invalid_input_or_unconfirmed_response"}))
        sys.exit(1)
