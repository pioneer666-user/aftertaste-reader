# Aftertaste Reader · 回味

English · [简体中文](README.zh-CN.md)

Aftertaste turns a question about a Git project into an interactive code walkthrough. Your AI builds the graph. You follow an input across files and branches, then open the source lines that explain the result. Each reference points to a specific commit.

[Download v0.1.0-rc.1](https://github.com/pioneer666-user/aftertaste-reader/releases/tag/v0.1.0-rc.1) · [Quick start](#quick-start-on-windows) · [Try the Marked example](#try-the-marked-example)

![A bookmark request in Apache Answer branches after the lookup. A new bookmark is saved, while a repeated request returns early.](docs/usage/assets/alpha2-bookmark-loop.png)

*Aftertaste 0.1.0-alpha.2 showing a repeated bookmark request in Apache Answer v1.5.0. © The Apache Software Foundation.* [View the source panel](docs/usage/assets/alpha2-bookmark-source.png) · [Original Go code](https://github.com/apache/answer/blob/3f1ed50f6776452c11b6ffdbdc767cd1887d629b/internal/service/collection/collection_service.go#L57-L63) · [License](docs/usage/assets/apache-answer-LICENSE.txt) · [NOTICE](docs/usage/assets/apache-answer-NOTICE.txt)

## Quick start on Windows

Have Node.js **24.x**, npm and Git **2.45 or later** on your PATH. The Marked example comes ready to read. To create a walkthrough for your own project, you also need an AI that can read local files and run terminal commands.

Download **aftertaste-reader-0.1.0-rc.1.tgz** and **SHA256SUMS.txt** from the [rc.1 release](https://github.com/pioneer666-user/aftertaste-reader/releases/tag/v0.1.0-rc.1). Open PowerShell in the download folder. The commands below verify the package and install it under your user profile. npm downloads the runtime dependencies. Keep this PowerShell session open for the examples below.

```powershell
$package = (Resolve-Path -LiteralPath 'aftertaste-reader-0.1.0-rc.1.tgz' -ErrorAction Stop).Path
$expected = ((Get-Content -LiteralPath 'SHA256SUMS.txt' -Raw -ErrorAction Stop).Trim() -split '\s+')[0]
if ((Get-FileHash -LiteralPath $package -Algorithm SHA256).Hash -ne $expected) {
    throw 'Package checksum mismatch.'
}
$tools = Join-Path $env:LOCALAPPDATA 'Aftertaste Reader'
npm install --prefix "$tools" --omit=dev "$package"
if ($LASTEXITCODE -ne 0) { throw 'Package installation failed.' }

$installed = Join-Path $tools 'node_modules/aftertaste-reader'
$cli = Join-Path $installed 'dist/cli/main.js'
$skill = Join-Path $installed 'skills/aftertaste-reader/SKILL.md'
```

## Try the Marked example

**Why does a newline between `Alpha` and `Beta` still produce no `<br>` when `breaks` is on?** The package includes two walkthroughs of the same input in Marked v15.0.12. The walkthrough text is in Chinese. You can switch the reader controls to English.

- **Main path.** Open the lexer's rule selection. With GitHub Flavored Markdown (GFM) off, Marked uses its normal inline rules and the bare newline stays in the text.
- **Deep dive.** Switch on GFM and predict where the first text match stops. The tutorial reveals the answer in the following step. You can also explore on your own. Pick up the input card at the first node and trade it at each scan to see `Alpha\nBeta` become `\nBeta` and then a `br` token.

In the same PowerShell session, change to a folder where you want to keep a fresh Marked clone. The commands check out the commit used by the example, copy both walkthroughs from the installed package and print the private link for the main path.

```powershell
git clone https://github.com/markedjs/marked.git marked-aftertaste-trial
if ($LASTEXITCODE -ne 0) { throw 'Marked clone failed.' }
$project = (Resolve-Path -LiteralPath 'marked-aftertaste-trial').Path
git -C "$project" checkout --detach b4eb83bbb48107720d95162ccecf829ba16be91e
if ($LASTEXITCODE -ne 0) { throw 'Could not check out the example commit.' }

$example = Join-Path $installed 'skills/aftertaste-reader/assets/examples/marked-breaks'
$loops = Join-Path $project 'docs/aftertaste/loops'
New-Item -ItemType Directory -Path $loops -Force | Out-Null
foreach ($id in 'marked-breaks-mainline', 'marked-breaks-deep') {
    Copy-Item -LiteralPath (Join-Path $example $id) -Destination $loops -Recurse -ErrorAction Stop
}
node "$cli" open-reader --project "$project" --mode link --target '#aftertaste-loop/marked-breaks-mainline/input'
```

Paste the returned `url` into your local browser. To open the deep dive, run the following command and use its URL. [Example guide (中文)](skills/aftertaste-reader/assets/examples/marked-breaks/README.md)

```powershell
node "$cli" open-reader --project "$project" --mode link --target '#aftertaste-loop/marked-breaks-deep/input'
```

## Ask about your own project

Run `$skill` in the installation session to print the full path to the AI instructions. Give that path and the full path of a local Git project with at least one commit to your AI. Here is a prompt you can adapt.

> Read the Skill at “full path to SKILL.md”. In “full path to my project”, what happens if the same request is submitted twice? Build a walkthrough of the main path that shows whether the second request writes to the database. Show me where the code decides, then open the walkthrough for me.

For a deeper walkthrough, ask the AI to trace the input until it changes, is rejected or is written. You can also ask for file-by-file explanations. Aftertaste stores walkthroughs and personal reading records in the project. The reader loads source from the pinned Git commit. Your AI host and its settings determine how it processes source during generation.

## Stop and reopen

The example runs a background reader. Stop it with the command below. Stopping revokes its private links and sessions. Run the same `open-reader` command to reopen your walkthrough with a fresh link.

```powershell
node "$cli" stop-reader --project "$project"
```

## Build from source

From the repository root, use Node.js 24 and run `npm ci`, `npm run typecheck` and `npm pack` in order. The last command builds the CLI and web app and writes the tarball to the current directory.

## Guides and license

[Reader guide (中文)](https://github.com/pioneer666-user/aftertaste-reader/blob/v0.1.0-rc.1/docs/usage/file-reader.md) · [Authoring guide (中文)](https://github.com/pioneer666-user/aftertaste-reader/blob/v0.1.0-rc.1/docs/usage/generation-skill.md) · [Report an issue](https://github.com/pioneer666-user/aftertaste-reader/issues)

Aftertaste Reader is licensed under the [MIT License](LICENSE). Bundled dependencies have their own licenses. See the [third-party notices](THIRD-PARTY-NOTICES.md) and `dist/web/third-party-licenses.md` in the installed package.
