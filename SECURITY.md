# Security

The currently maintained code line is 0.1.x. There is no guaranteed response time,
security audit, or promise that browser/model inputs are safe for every workload.

Please do not post secrets, private text, or a weaponized exploit in a public issue.
If GitHub shows **Report a vulnerability** for this repository, use its private
vulnerability reporting flow. Otherwise, open a minimal non-sensitive issue
asking the repository owner to establish a private reporting channel. No private
email address or named security contact has been designated here.

The application owner chooses model/runtime resources. Runtime JS is executable
code: use the hash-locked, reviewed distribution and trusted explicit sources.
The SDK limits asset sizes, text, voice IDs, speed, and returned audio duration,
but cannot prevent every browser OOM or runtime-level fault. Serve locally or via
HTTPS, retain an immediate stop action, and test your actual CSP/CORS deployment.

This project does not send text to a cloud speech service. Explicit URL resources
still make network requests to their chosen hosts, and a host may log those asset
requests. No telemetry, third-party startup scripts, or hidden fallback service is
included in the SDK or page.
