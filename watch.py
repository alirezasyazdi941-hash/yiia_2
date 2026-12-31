"""YIIA watcher: checks sites in watch.json and sends Web Push for new matching items."""
import html.parser, json, os, pathlib, sys, urllib.parse, urllib.request
import xml.etree.ElementTree as ET


def norm(text):
    return text.replace("ي", "ی").replace("ك", "ک").replace("\u200c", " ").casefold()


class Links(html.parser.HTMLParser):
    def __init__(self, base):
        super().__init__()
        self.base, self.href, self.text, self.items = base, None, [], []

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self.href, self.text = dict(attrs).get("href"), []

    def handle_data(self, data):
        if self.href:
            self.text.append(data)

    def handle_endtag(self, tag):
        if tag == "a" and self.href:
            title = " ".join("".join(self.text).split())
            url = urllib.parse.urljoin(self.base, self.href)
            if len(title) >= 12 and url.startswith(("http://", "https://")):
                self.items.append({"title": title, "url": url})
            self.href = None


def parse(body, base):
    """RSS / Atom first, plain HTML links otherwise."""
    try:
        root = ET.fromstring(body)
    except ET.ParseError:
        root = None
    if root is not None and root.tag.split("}")[-1] in ("rss", "feed", "RDF"):
        items = []
        for node in root.iter():
            if node.tag.split("}")[-1] not in ("item", "entry"):
                continue
            title = link = ""
            for child in node:
                name = child.tag.split("}")[-1]
                if name == "title":
                    title = (child.text or "").strip()
                elif name == "link" and child.get("rel", "alternate") == "alternate":
                    link = (child.get("href") or child.text or "").strip()
            url = urllib.parse.urljoin(base, link)
            if title and link and url.startswith(("http://", "https://")):
                items.append({"title": title, "url": url})
        return items
    parser = Links(base)
    parser.feed(body.decode("utf-8", "replace"))
    return parser.items


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "YIIA-Watcher/1.0"})
    with urllib.request.urlopen(req, timeout=30) as res:
        return res.read(3_000_000)


def notify(title, body, url):
    from pywebpush import webpush
    webpush(
        subscription_info=json.loads(os.environ["PUSH_SUBSCRIPTION"]),
        data=json.dumps({"title": title, "body": body, "url": url}, ensure_ascii=False),
        vapid_private_key=os.environ["VAPID_PRIVATE_KEY"],
        vapid_claims={"sub": "mailto:Alireza_Yazdi@nononick.ir"},
        ttl=86400,
    )


def read(path, default):
    p = pathlib.Path(path)
    return json.loads(p.read_text("utf-8")) if p.exists() else default


def write(path, value):
    pathlib.Path(path).write_text(json.dumps(value, ensure_ascii=False, indent=1), "utf-8")


def main():
    if os.environ.get("TEST_PUSH") == "true":
        notify("YIIA", "اعلان آزمایشی رسید ✅", "./#/reminders")
        return
    watches = read("watch.json", {"watches": []})["watches"]
    state, feed = read("watch-state.json", {}), read("watch-feed.json", [])
    failed = 0
    for w in watches:
        url, keys = w["url"], [norm(k) for k in w.get("keywords", [])]
        try:
            items = parse(fetch(url), url)
            if not items:
                raise ValueError("no items found")
            matched = [i for i in items if not keys or any(k in norm(i["title"]) for k in keys)]
            seen = state.get(url)
            fresh = [] if seen is None else list({i["url"]: i for i in matched if i["url"] not in seen}.values())
            if fresh:
                more = f" (+{len(fresh) - 1} مورد دیگر)" if len(fresh) > 1 else ""
                notify("YIIA — مطلب تازه", fresh[0]["title"][:180] + more, fresh[0]["url"])
                feed = (fresh + feed)[:50]
            # saved only after a successful push, so a failed one is retried
            state[url] = (list(seen or []) + [i["url"] for i in matched if i["url"] not in (seen or [])])[-500:]
            print(f"OK {url}: {len(items)} items, {len(fresh)} new")
        except Exception as err:
            failed += 1
            print(f"FAIL {url}: {type(err).__name__}: {err}")
    write("watch-state.json", state)
    write("watch-feed.json", feed)
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
