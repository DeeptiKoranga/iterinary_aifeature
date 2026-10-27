"""Scan added lines in the current diff for project rule violations.

Usage:
  python scripts/check_style.py            # staged + unstaged vs HEAD (git add new files first)
  python scripts/check_style.py main       # vs a base ref (e.g. before a PR)
  python scripts/check_style.py --selftest
Exit 1 if anything is flagged.
"""
import re
import subprocess
import sys

# (name, pattern) checked against every added line
LINE_RULES = [
    ("secret", re.compile(r"(sk-ant-[\w-]{10,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|(api[_-]?key|secret|token)\s*[:=]\s*['\"][^'\"]{8,})", re.I)),
    ("email (PII)", re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")),
    ("phone (PII)", re.compile(r"\+\d{1,3}[ -]?\d[\d -]{7,}\d|(?<![\d-])\d{5}[ -]?\d{5}(?![\d-])")),
    ("trailing whitespace", re.compile(r"[ \t]+$")),
    ("TODO without issue", re.compile(r"\bTODO\b(?!.*#\d+)")),
]
ALLOW = re.compile(r"noreply@anthropic\.com|example\.(com|org)|check-style: ignore")
GOLDEN = re.compile(r"05-evals/golden-set/golden-v\d+\.csv$")


def check_diff(diff):
    """Return list of (file, line_no, rule, text) for a unified diff."""
    problems, path, line_no, status = [], None, 0, {}
    for raw in diff.splitlines():
        if raw.startswith("diff --git"):
            path = None
        elif raw.startswith("--- "):
            status["old"] = raw[4:]
        elif raw.startswith("+++ "):
            path = raw[6:] if raw.startswith("+++ b/") else None
            if path == "scripts/check_style.py":  # its own patterns and fixtures
                path = None
            # editing an existing golden version breaks hard rule 3
            if path and GOLDEN.search(path) and status.get("old") != "/dev/null":
                problems.append((path, 0, "golden set edited in place (make a new version)", ""))
        elif raw.startswith("@@"):
            line_no = int(re.search(r"\+(\d+)", raw).group(1)) - 1
        elif path and raw.startswith("+"):
            line_no += 1
            text = raw[1:]
            if ALLOW.search(text):
                continue
            for name, rx in LINE_RULES:
                if rx.search(text):
                    problems.append((path, line_no, name, text.strip()[:80]))
        elif path and not raw.startswith("-"):
            line_no += 1
    return problems


def main(argv):
    if argv[:1] == ["--selftest"]:
        return selftest()
    base = argv[0] if argv else "HEAD"
    diff = subprocess.run(["git", "diff", "-U0", base], capture_output=True, text=True, encoding="utf-8").stdout
    problems = check_diff(diff)
    for f, n, rule, text in problems:
        print(f"{f}:{n}: {rule}: {text}")
    print("check_style: clean" if not problems else f"check_style: {len(problems)} issue(s)")
    return 1 if problems else 0


def selftest():
    diff = """diff --git a/x.py b/x.py
--- a/x.py
+++ b/x.py
@@ -1,0 +1,6 @@
+ok = 1  # 2026-10-27
+key = "sk-ant-abcdefghijklmnop"
+mail me at jane@gmail.com
+bye = 2\t
+call 98765 43210
+or +91 98765 43210
diff --git a/05-evals/golden-set/golden-v1.csv b/05-evals/golden-set/golden-v1.csv
--- a/05-evals/golden-set/golden-v1.csv
+++ b/05-evals/golden-set/golden-v1.csv
@@ -3,0 +3,1 @@
+g7,happy,hi,real: x,y,z,v1
diff --git a/05-evals/golden-set/golden-v2.csv b/05-evals/golden-set/golden-v2.csv
--- /dev/null
+++ b/05-evals/golden-set/golden-v2.csv
@@ -0,0 +1,1 @@
+id,category
"""
    rules = [(f, n, r) for f, n, r, _ in check_diff(diff)]
    assert ("x.py", 2, "secret") in rules, rules
    assert ("x.py", 3, "email (PII)") in rules, rules
    assert ("x.py", 4, "trailing whitespace") in rules, rules
    assert ("x.py", 5, "phone (PII)") in rules, rules
    assert ("x.py", 6, "phone (PII)") in rules, rules
    assert not any(n == 1 for f, n, _ in rules if f == "x.py"), rules
    assert any(f.endswith("golden-v1.csv") and "in place" in r for f, _, r in rules), rules
    assert not any(f.endswith("golden-v2.csv") for f, _, _ in rules), rules
    print("selftest: ok")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
