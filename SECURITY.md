# Security Policy

## Reporting a vulnerability

If you discover a security vulnerability in AlienX SmartHome, please report it privately rather than opening a public GitHub issue.

Use either private route:

- [GitHub's private report form](https://github.com/AlienX420710/alienx-smarthome/security/advisories/new) (recommended). Only the owners can see it, and the fix can be worked on there.
- Email **alienx@alienxsmarthome.com**.

For an ordinary problem that is not a security risk, [open an issue](https://github.com/AlienX420710/alienx-smarthome/issues/new/choose) or use the [report form on the site](https://alienxsmarthome.com/status/report/).

Please include, when possible:

- A clear description of the vulnerability and its potential impact
- The affected page, endpoint, component, or dependency
- Steps to reproduce the issue
- Any relevant request/response details, logs, screenshots, or proof of concept
- A suggested mitigation, if you have one

Please do not include passwords, API keys, tokens, personal data, or other secrets in the report unless they are necessary to demonstrate the vulnerability. Redact sensitive values whenever possible.

## Response process

We will acknowledge security reports as soon as reasonably possible, investigate the report, and work toward a fix or mitigation. Reports will be handled privately while the issue is being evaluated and remediated.

If a report is determined to be a false positive or outside the project's security scope, we will provide an explanation where appropriate.

## Scope

This policy covers the AlienX SmartHome website, its application code, deployment configuration, and project dependencies maintained in this repository.

Third-party services and infrastructure are outside the project's direct control. Vulnerabilities in those services should also be reported to their respective providers when appropriate.

## Supported versions

Only the current `main` branch is actively maintained. Security fixes are applied to the current production codebase.

## Enforcement and verification

[QUALITY.md](QUALITY.md) defines the mandatory PR and production release gates.
[docs/project-state.md](docs/project-state.md) records revision-specific findings
and evidence. Reporting policy and automated checks do not imply that every
account control, delivery path, or recovery procedure has been verified.
