"""Scan added lines on this branch for project rule violations.

Diffs the working tree (committed + uncommitted, tracked files) against the
merge-base with the base ref, so everything the PR will contain is checked.

Usage:
  python scripts/check_style.py              # vs merge-base with origin/main
  python scripts/check_style.py <base-ref>   # vs merge-base with another ref
  python scripts/check_style.py --selftest
`git add` new files first; untracked files aren't in the diff.
Exit 0 clean, 1 issues found, 2 git error (bad ref, not a repo).
"""
import re
import subprocess
import sys

# (name, pattern) checked against every added line
LINE_RULES = [
    ("secret", re.compile(r"(sk-ant-[\w-]{10,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|(api[_-]?key|secret|token)\s*[:=]\s*['\"][^'\"]{8,})", re.I)),
    ("email (PII)", re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")),
    # international (+CC ...) or Indian mobile (starts 6-9); skips unix timestamps
    ("phone (PII)", re.compile(r"\+\d{1,3}[ -]?\d[\d -]{7,}\d|(?<![\d-])[6-9]\d{4}[ -]?\d{5}(?![\d-])")),
    ("trailing whitespace", re.compile(r"[ \t]+$")),
    ("TODO without issue", re.compile(r"\bTODO\b(?!.*#\d+)")),
]
# only exempts the email rule; never secrets or phones
EMAIL_ALLOW = re.compile(r"noreply@anthropic\.com|@example\.(com|org)\b")
GOLDEN = re.compile(r"05-evals/golden-set/golden-v\d+\.csv$")
SELF = "scripts/check_style.py"  # its own patterns and fixtures


def check_diff(diff):
    """Return list of (file, line_no, rule, text) for a --no-renames unified diff."""
    problems, path, line_no = [], None, 0
    for raw in diff.splitlines():
        if raw.startswith("diff --git"):
            path = None
        elif raw.startswith("--- "):
            # an existing golden version modified, deleted, or renamed breaks hard rule 3
            old = raw[6:] if raw.startswith("--- a/") else None
            if old and GOLDEN.search(old):
                problems.append((old, 0, "released golden set changed/deleted (make a new version)", ""))
        elif raw.startswith("+++ "):
            path = raw[6:] if raw.startswith("+++ b/") else None
            if path == SELF:
                path = None
        elif raw.startswith("@@"):
            line_no = int(re.search(r"\+(\d+)", raw).group(1)) - 1
        elif path and raw.startswith("+"):
            line_no += 1
            text = raw[1:]
            for name, rx in LINE_RULES:
                if name == "email (PII)" and EMAIL_ALLOW.search(text):
                    continue
                if rx.search(text):
                    problems.append((path, line_no, name, text.strip()[:80]))
        elif path and not raw.startswith("-"):
            line_no += 1
    return problems


def git(*args):
    r = subprocess.run(["git", *args], capture_output=True, text=True, encoding="utf-8")
    if r.returncode != 0:
        print(f"check_style: git {' '.join(args)} failed: {r.stderr.strip()}", file=sys.stderr)
        sys.exit(2)
    return r.stdout


def main(argv):
    if argv[:1] == ["--selftest"]:
        return selftest()
    ref = argv[0] if argv else "origin/main"
    base = git("merge-base", ref, "HEAD").strip()
    problems = check_diff(git("diff", "-U0", "--no-renames", base))
    for f, n, rule, text in problems:
        print(f"{f}:{n}: {rule}: {text}")
    print("check_style: clean" if not problems else f"check_style: {len(problems)} issue(s)")
    return 1 if problems else 0


def selftest():
    diff = """diff --git a/x.py b/x.py
--- a/x.py
+++ b/x.py
@@ -1,0 +1,10 @@
+ok = 1  # 2026-10-27
+key = "sk-ant-abcdefghijklmnop"
+mail me at jane@gmail.com
+bye = 2\t
+call 98765 43210
+or +91 98765 43210
+ts = 1730000000
+contact: someone@example.com
+curl https://api.example.com -H 'api_key="sk-ant-abcdefghijklmnop"'
+x = 1  # check-style: ignore sk-ant-abcdefghijklmnop
diff --git a/05-evals/golden-set/golden-v1.csv b/05-evals/golden-set/golden-v1.csv
--- a/05-evals/golden-set/golden-v1.csv
+++ b/05-evals/golden-set/golden-v1.csv
@@ -3,0 +3,1 @@
+g7,happy,hi,real: x,y,z,v1
diff --git a/05-evals/golden-set/golden-v3.csv b/05-evals/golden-set/golden-v3.csv
--- a/05-evals/golden-set/golden-v3.csv
+++ /dev/null
@@ -1,1 +0,0 @@
-id,category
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
    assert not any(n in (1, 7, 8) for f, n, _ in rules if f == "x.py"), rules  # date, timestamp, example email
    assert ("x.py", 9, "secret") in rules, rules  # example.com doesn't exempt secrets
    assert ("x.py", 10, "secret") in rules, rules  # no ignore marker for secrets
    golden = [(f, r) for f, _, r in rules if "golden" in f]
    assert any(f.endswith("golden-v1.csv") for f, _ in golden), rules  # edited in place
    assert any(f.endswith("golden-v3.csv") for f, _ in golden), rules  # deleted
    assert not any(f.endswith("golden-v2.csv") for f, _ in golden), rules  # new version is fine
    print("selftest: ok")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
