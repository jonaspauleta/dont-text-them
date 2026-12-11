You are re-reviewing fixes for one task in the git repository at {repo} (branch build/v1). This review is scoped to the fix only.

The findings under re-review: read the previous review at {workspace}/task-{n}-review-{previous round}.md (its Critical and Important issues, and any spec gaps).
The task brief: {workspace}/task-{n}-brief.md. Global constraints: {workspace}/constraints.md.
The implementer's report, with a fix report appended: {workspace}/task-{n}-report.md

The fix diff: FIX_BASE is the commit hash stored in {workspace}/task-{n}-reviewed-head.txt. Get the diff with: git -C {repo} diff -U10 $(cat {workspace}/task-{n}-reviewed-head.txt)..HEAD
You are read-only: change nothing. Do not re-run test suites.

For each finding from the previous review, give a verdict: ADDRESSED or NOT ADDRESSED, with file:line evidence.
Then flag any new Critical or Important breakage introduced by the fix diff itself. Observations outside the fix diff go under "Out of scope (deferred)".

End your reply with exactly one line in this form, counting only findings still open plus new breakage:
VERDICT: {"spec":"pass","quality":"approved","critical":0,"important":0,"minor":0,"cannot_verify":0}
Use "fail" and "needs_fixes" where they apply.
