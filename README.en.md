# Aftertaste Reader · 回味

[简体中文](README.md) · English

Know how to build basic features, but want to understand a real project? Aftertaste lets an AI guide connect a question across files into a reading path. Follow the graph and open the source lines that determine the result, pinned to a Git commit.

[Get packages and checksums](https://github.com/pioneer666-user/aftertaste-reader/releases) · [First installation](#first-installation) · [Share feedback](https://github.com/pioneer666-user/aftertaste-reader/issues)

## Start with a question

You need a local Git project with a commit; you do not need to generate file-by-file explanations first. After installation, replace the paths and question below and send this to an AI that can access local files:

> Explicitly read “full Skill path” and create an Aftertaste loop for “full Git project path” answering: “If the same request is submitted twice, will it write to the database again?” This time I want to understand the main path and result. Tell me how to open it.

When requesting each loop, you can instead choose **trace the reasons and where data goes**: answer the same question, then compare a condition that changes the result or follow data to where it is transformed, blocked, written, or takes effect. **Understand the main path and result** follows the key steps to the outcome, useful for seeing what happens first. Both can open the decisive source lines. The separate project teaching style describes your background and how you prefer explanations.

For example, when the same user bookmarks the same question a second time, Apache Answer finds the existing relation and returns early, skipping insertion and the counter update. Follow both paths on the graph and open the relevant source. When helpful, the AI can also use a step-by-step tutorial or cards to compare data changes.

![Aftertaste loop graph: a bookmark request is looked up, then branches into first bookmark or early return.](docs/usage/assets/alpha2-bookmark-loop.png)

![Aftertaste source comparison: the early-return Go condition on the left and an explanation of the target and existing relation on the right.](docs/usage/assets/alpha2-bookmark-source.png)

Screenshots show Aftertaste `0.1.0-alpha.2` and [Apache Answer v1.5.0 at a fixed commit](https://github.com/apache/answer/commit/3f1ed50f6776452c11b6ffdbdc767cd1887d629b). Source excerpts are used under Apache License 2.0, copyright The Apache Software Foundation. [Source lines](https://github.com/apache/answer/blob/3f1ed50f6776452c11b6ffdbdc767cd1887d629b/internal/service/collection/collection_service.go#L57-L63) · [License](docs/usage/assets/apache-answer-LICENSE.txt) · [NOTICE](docs/usage/assets/apache-answer-NOTICE.txt)

Try the [Marked line break example](skills/aftertaste-reader/assets/examples/marked-breaks/README.md) (in Chinese). Read the main path or open the deeper loop to pick up cards on your own or follow the prediction tutorial.

## First installation

These instructions use Windows PowerShell. You need Node.js 24, npm, Git 2.45+, a local project with a Git commit, and an AI that can read local files and run terminal commands. Check `node --version`, `npm --version`, and `git --version`; Node should report `v24.x`.

Get `aftertaste-reader-*.tgz` and its checksum from the [release list](https://github.com/pioneer666-user/aftertaste-reader/releases); for a local candidate use the package supplied to you. Enter the full package path and project directory when prompted. npm downloads runtime dependencies:

```powershell
$package = (Resolve-Path -LiteralPath (Read-Host 'Full path to the Aftertaste package') -ErrorAction Stop).Path
$tools = Join-Path $env:LOCALAPPDATA 'Aftertaste Reader'
New-Item -ItemType Directory -Path $tools -Force | Out-Null
npm install --prefix "$tools" --omit=dev "$package"
if ($LASTEXITCODE -ne 0) { throw 'Installation failed; see npm output.' }
$project = (Resolve-Path -LiteralPath (Read-Host 'Git project directory to read') -ErrorAction Stop).Path
$installed = Join-Path $tools 'node_modules/aftertaste-reader'
$skill = Join-Path $installed 'skills/aftertaste-reader/SKILL.md'
$skill
$project
```

Put the two output paths into the question above. The AI will ask for any missing route, project teaching style, or depth, and check Git visibility before writing. It pins the starting HEAD by default; you can name another local commit. To read file by file, ask the AI to “generate a small first batch of file explanations for this project and tell me how to open the first one.”

The reader runs locally. Explanations, loops, and personal reading records are stored in the project being read. How source code is sent to a model during generation depends on your AI host and its settings.

## Open and stop the reader

Ask an AI that has read the Skill to “open the Aftertaste reader.” If the browser does not open, paste the complete private link returned by the AI or terminal into a local browser; you can also ask for “just the link.” Keep this link private; it expires when the service stops.

You can also start it yourself in PowerShell:

```powershell
$tools = Join-Path $env:LOCALAPPDATA 'Aftertaste Reader'
$cli = Join-Path $tools 'node_modules/aftertaste-reader/dist/cli/main.js'
$project = (Resolve-Path -LiteralPath (Read-Host 'Git project directory to read') -ErrorAction Stop).Path
node "$cli" serve --project "$project"
```

Copy the `url` from the terminal into your browser. Open a saved loop from the top bar or choose a file explanation from the sidebar. Offline, the page, fonts, and existing explanations are served locally; source comes from the original project's Git commit. If the port is in use, add `--port 4318` or another free port. Press Ctrl+C in the terminal and wait for `status=stopped`; run the same command to reopen later.

Replace `serve` with `open-reader` to request the default browser, adding `--mode link` for a link only. The background service continues after the command exits: ask the AI to stop it or run `node "$cli" stop-reader --project "$project"`. A normal address-bar link reopens in the same browser while the service runs; use the private link in another browser and a new private link after restart.

For more, see the repository's [reader guide](https://github.com/pioneer666-user/aftertaste-reader/blob/dev/docs/usage/file-reader.md) and [explanation and loop generation guide](https://github.com/pioneer666-user/aftertaste-reader/blob/dev/docs/usage/generation-skill.md).

## Build a local package

Maintainers use Node.js 24 and the repository lockfile in a clean checkout:

```powershell
npm ci
npm run typecheck
$packageDir = Join-Path ([System.IO.Path]::GetTempPath()) 'aftertaste-pack'
New-Item -ItemType Directory -Path $packageDir -Force | Out-Null
npm pack --pack-destination "$packageDir"
```

`npm pack` builds the CLI and web app first. Running the packaged product requires Node.js, npm, and Git. The current local candidate is `0.1.0-alpha.3`; see the release list for public downloads.

## License

Aftertaste's code, product Skill, documentation, design, and development records use the [MIT License](LICENSE). Web build dependencies are listed in `dist/web/third-party-licenses.md` in the package; see [third-party notices](THIRD-PARTY-NOTICES.md) for other attribution. [Development and current specifications](https://github.com/pioneer666-user/aftertaste-reader/blob/dev/AGENTS.md).
