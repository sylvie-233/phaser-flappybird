<#
.SYNOPSIS
    像素小鸟 · Flappy Bird 本地运维脚本（pnpm + Turborepo monorepo，Web + Electron + Android）。

.DESCRIPTION
    封装 flappybird-monorepo 的常用操作：安装依赖、开发（Web / 桌面端）、构建、
    打 NSIS 安装包、单测 / 类型检查 / ESLint、清理产物，以及素材与图标重新生成。

    移动端：apps/mobile 用 Capacitor 9 封装 Web 构建产物，mobile:* 动作负责同步与出包
    （打包 APK 需要 JDK 21 与 Android Studio / Android SDK）。

    依赖均已配置国内镜像（flappybird-monorepo/.npmrc 中的 npm 源与 electron_mirror）。

.PARAMETER Action
    要执行的操作，默认 status：
      status        查看环境、依赖与构建产物状态，并列出常用命令
      install       安装全部工作区依赖（首次安装会下载 Electron 二进制）
      dev           启动 Web 开发服务器（Vite，http://localhost:5173）
      dev:desktop   构建共享包后启动 Electron（Forge + Vite HMR）
      build         全量构建（共享包 + Web + 桌面 package 目录）
      build:web     仅构建 Web 静态站点（apps/web/dist）
      build:desktop 仅构建桌面 package 目录（apps/desktop/out/）
      make          构建 NSIS 简体中文安装包（仅 Windows）→ apps/desktop/out/make/nsis/
      preview       构建 Web 后本地预览产物（http://localhost:4173）
      test          运行 core / game 的 vitest 单元测试
      typecheck     全仓 TypeScript 检查
      lint          全仓 ESLint（--max-warnings 0）
      clean         清理构建产物（dist / out / .vite / .turbo）
      assets        重新生成游戏素材 PNG（packages/game/assets/）
      icons         重新生成应用图标（apps/desktop/assets/）
      mobile:sync   构建 Web 产物并同步到 Android 工程（cap sync android）
      mobile:android 同步后打开 Android Studio（首次在这里完成 Gradle Sync）
      mobile:apk:debug 同步后构建 debug APK（需要 JDK 21 与 Android SDK）

.PARAMETER PythonExe
    assets / icons 使用的 Python 可执行文件名，默认自动探测 python / py / python3。

.EXAMPLE
    pwsh ./manage.ps1 status

.EXAMPLE
    pwsh ./manage.ps1 install

.EXAMPLE
    pwsh ./manage.ps1 dev

.EXAMPLE
    pwsh ./manage.ps1 dev:desktop

.EXAMPLE
    pwsh ./manage.ps1 build:web

.EXAMPLE
    pwsh ./manage.ps1 make

.EXAMPLE
    pwsh ./manage.ps1 assets
#>
#Requires -Version 7.0
[CmdletBinding()]
param(
    [Parameter(Position = 0)]
    [ValidateSet(
        'status', 'install', 'dev', 'dev:desktop', 'build', 'build:web', 'build:desktop',
        'make', 'preview', 'test', 'typecheck', 'lint', 'clean', 'assets', 'icons',
        'mobile:sync', 'mobile:android', 'mobile:apk:debug'
    )]
    [string]$Action = 'status',

    [string]$PythonExe
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# 统一 UTF-8 输出，避免中文在重定向/管道中乱码
$OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$ScriptRoot = $PSScriptRoot
$MonorepoRoot = Join-Path $ScriptRoot 'flappybird-monorepo'
$WebDist = Join-Path $MonorepoRoot 'apps/web/dist'
$DesktopOut = Join-Path $MonorepoRoot 'apps/desktop/out'
$NsisDir = Join-Path $DesktopOut 'make/nsis'

function Assert-Prerequisites {
    if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
        throw '未找到 pnpm 命令，请先安装 Node.js（>= 20.11），并执行 corepack enable（或 npm install -g pnpm）。'
    }

    if (-not (Test-Path -LiteralPath (Join-Path $MonorepoRoot 'package.json'))) {
        throw "未找到 monorepo 目录：$MonorepoRoot"
    }
}

function Assert-DependenciesInstalled {
    if (-not (Test-Path -LiteralPath (Join-Path $MonorepoRoot 'node_modules'))) {
        throw '依赖尚未安装，请先执行：pwsh ./manage.ps1 install'
    }
}

function Invoke-Pnpm {
    param(
        [Parameter(Mandatory)]
        [string[]]$PnpmArgs
    )

    Push-Location $MonorepoRoot
    try {
        & pnpm @PnpmArgs
        if ($LASTEXITCODE -ne 0) {
            throw "pnpm $($PnpmArgs -join ' ') 执行失败（退出码 $LASTEXITCODE）。"
        }
    }
    finally {
        Pop-Location
    }
}

# 长期运行的命令（dev / preview）：手动中断不视为错误
function Invoke-InteractivePnpm {
    param(
        [Parameter(Mandatory)]
        [string[]]$PnpmArgs
    )

    Push-Location $MonorepoRoot
    try {
        & pnpm @PnpmArgs
        if ($LASTEXITCODE -ne 0) {
            Write-Host "命令已结束（退出码 $LASTEXITCODE）。" -ForegroundColor DarkGray
        }
    }
    finally {
        Pop-Location
    }
}

function Resolve-Python {
    $candidates = @()
    if ($PythonExe) { $candidates += $PythonExe }
    $candidates += @('python', 'py', 'python3')

    foreach ($candidate in $candidates) {
        if (Get-Command $candidate -ErrorAction SilentlyContinue) {
            return $candidate
        }
    }

    throw '未找到 Python，请安装 Python 3（并确保 python 命令可用），或通过 -PythonExe 指定路径。'
}

function Invoke-PythonScript {
    param(
        [Parameter(Mandatory)]
        [string]$RelativeScript
    )

    $python = Resolve-Python
    $scriptPath = Join-Path $ScriptRoot $RelativeScript

    if (-not (Test-Path -LiteralPath $scriptPath)) {
        throw "未找到脚本：$scriptPath"
    }

    & $python $scriptPath
    if ($LASTEXITCODE -ne 0) {
        throw "$RelativeScript 执行失败（退出码 $LASTEXITCODE），请确认已安装 Pillow：pip install pillow"
    }
}

function Write-Status {
    Write-Host ''
    Write-Host '像素小鸟 · Flappy Bird 项目状态' -ForegroundColor Cyan
    Write-Host ''

    $node = Get-Command node -ErrorAction SilentlyContinue
    if ($node) {
        $nodeVersion = (& node --version) 2>$null
        Write-Host "  Node.js      $nodeVersion"
    }
    else {
        Write-Host '  Node.js      未安装（需要 >= 20.11）' -ForegroundColor Red
    }

    $pnpm = Get-Command pnpm -ErrorAction SilentlyContinue
    if ($pnpm) {
        $pnpmVersion = (& pnpm --version) 2>$null
        Write-Host "  pnpm         $pnpmVersion"
    }
    else {
        Write-Host '  pnpm         未安装（corepack enable 或 npm install -g pnpm）' -ForegroundColor Red
    }

    Write-Host "  代码目录     $MonorepoRoot"

    if (Test-Path -LiteralPath (Join-Path $MonorepoRoot 'node_modules')) {
        Write-Host '  依赖状态     已安装' -ForegroundColor Green
    }
    else {
        Write-Host '  依赖状态     未安装（pwsh ./manage.ps1 install）' -ForegroundColor Yellow
    }

    if (Test-Path -LiteralPath $WebDist) {
        Write-Host '  Web 产物     已构建（apps/web/dist）' -ForegroundColor Green
    }
    else {
        Write-Host '  Web 产物     未构建（pwsh ./manage.ps1 build:web）' -ForegroundColor DarkGray
    }

    $nsisExe = $null
    if (Test-Path -LiteralPath $NsisDir) {
        $nsisExe = Get-ChildItem -LiteralPath $NsisDir -Filter '*.exe' -ErrorAction SilentlyContinue |
            Select-Object -First 1
    }
    if ($nsisExe) {
        Write-Host "  安装包       已生成：$($nsisExe.FullName)" -ForegroundColor Green
    }
    elseif (Test-Path -LiteralPath $DesktopOut) {
        Write-Host '  桌面产物     package 目录已构建（pwsh ./manage.ps1 make 生成安装包）' -ForegroundColor Green
    }
    else {
        Write-Host '  桌面产物     未构建（pwsh ./manage.ps1 build:desktop）' -ForegroundColor DarkGray
    }

    Write-Host ''
    Write-Host '常用操作：' -ForegroundColor Cyan
    Write-Host '  pwsh ./manage.ps1 install       安装依赖（国内镜像已配置）'
    Write-Host '  pwsh ./manage.ps1 dev           Web 开发 → http://localhost:5173'
    Write-Host '  pwsh ./manage.ps1 dev:desktop   桌面端开发（Forge + Vite HMR）'
    Write-Host '  pwsh ./manage.ps1 build:web     构建 Web 静态站点'
    Write-Host '  pwsh ./manage.ps1 make          生成 NSIS 安装包（仅 Windows）'
    Write-Host '  pwsh ./manage.ps1 test|typecheck|lint   单测 / 类型检查 / ESLint'
    Write-Host ''
    Write-Host '游戏操作：空格 / ↑ / 点击画布 拍翅 · P 暂停 · M 静音 · R 结算界面重开'
}

Assert-Prerequisites

switch ($Action) {
    'status' {
        Write-Status
    }

    'install' {
        Write-Host '安装全部工作区依赖（首次会下载 Electron 二进制，已配置国内镜像）...' -ForegroundColor Cyan
        Invoke-Pnpm -PnpmArgs @('install')
        Write-Host '依赖安装完成。' -ForegroundColor Green
    }

    'dev' {
        Assert-DependenciesInstalled
        Write-Host '启动 Web 开发服务器：http://localhost:5173（Ctrl+C 结束）' -ForegroundColor Cyan
        Invoke-InteractivePnpm -PnpmArgs @('run', 'dev')
    }

    'dev:desktop' {
        Assert-DependenciesInstalled
        Write-Host '构建共享包并启动 Electron（Forge + Vite HMR，Ctrl+C 结束）...' -ForegroundColor Cyan
        Invoke-InteractivePnpm -PnpmArgs @('run', 'dev:desktop')
    }

    'build' {
        Assert-DependenciesInstalled
        Write-Host '全量构建：共享包 + Web + 桌面 package 目录...' -ForegroundColor Cyan
        Invoke-Pnpm -PnpmArgs @('run', 'build')
        Write-Host '构建完成。' -ForegroundColor Green
    }

    'build:web' {
        Assert-DependenciesInstalled
        Write-Host '构建 Web 静态站点...' -ForegroundColor Cyan
        Invoke-Pnpm -PnpmArgs @('run', 'build:web')
        Write-Host "构建完成：$WebDist" -ForegroundColor Green
    }

    'build:desktop' {
        Assert-DependenciesInstalled
        Write-Host '构建桌面 package 目录...' -ForegroundColor Cyan
        Invoke-Pnpm -PnpmArgs @('run', 'build:desktop')
        Write-Host "构建完成：$DesktopOut" -ForegroundColor Green
    }

    'make' {
        Assert-DependenciesInstalled
        if (-not $IsWindows) {
            throw 'NSIS 安装包只能在 Windows 上生成；macOS / Linux 可用 build:desktop 得到免安装目录。'
        }
        Write-Host '构建 NSIS 简体中文安装包...' -ForegroundColor Cyan
        Invoke-Pnpm -PnpmArgs @('run', 'make')
        Write-Host "安装包已输出到：$NsisDir" -ForegroundColor Green
    }

    'preview' {
        Assert-DependenciesInstalled
        Write-Host '构建 Web 并启动本地预览...' -ForegroundColor Cyan
        Invoke-Pnpm -PnpmArgs @('run', 'build:web')
        Write-Host '预览地址：http://localhost:4173（Ctrl+C 结束）' -ForegroundColor Cyan
        Invoke-InteractivePnpm -PnpmArgs @('--filter', '@flappy/web', 'preview')
    }

    'test' {
        Assert-DependenciesInstalled
        Invoke-Pnpm -PnpmArgs @('run', 'test')
        Write-Host '单元测试通过。' -ForegroundColor Green
    }

    'typecheck' {
        Assert-DependenciesInstalled
        Invoke-Pnpm -PnpmArgs @('run', 'typecheck')
        Write-Host '类型检查通过。' -ForegroundColor Green
    }

    'lint' {
        Assert-DependenciesInstalled
        Invoke-Pnpm -PnpmArgs @('run', 'lint')
        Write-Host 'ESLint 通过。' -ForegroundColor Green
    }

    'clean' {
        Write-Host '清理构建产物（dist / out / .vite / .turbo）...' -ForegroundColor Cyan
        if (Test-Path -LiteralPath (Join-Path $MonorepoRoot 'node_modules')) {
            Invoke-Pnpm -PnpmArgs @('run', 'clean')
        }
        else {
            # 未安装依赖时 turbo 不可用，直接删除已知产物目录
            foreach ($dir in @(
                'apps/web/dist',
                'apps/desktop/out',
                'apps/desktop/.vite',
                'packages/core/dist',
                'packages/types/dist'
            )) {
                $full = Join-Path $MonorepoRoot $dir
                if (Test-Path -LiteralPath $full) {
                    Remove-Item -LiteralPath $full -Recurse -Force
                    Write-Host "  已删除 $dir"
                }
            }
        }
        Write-Host '清理完成。' -ForegroundColor Green
    }

    'assets' {
        Write-Host '重新生成游戏素材（packages/game/assets/*.png）...' -ForegroundColor Cyan
        Invoke-PythonScript -RelativeScript 'scripts/generate-assets.py'
        Write-Host '素材已更新，重新构建或刷新开发服务器后生效。' -ForegroundColor Green
    }

    'icons' {
        Write-Host '重新生成应用图标（apps/desktop/assets/icon*）...' -ForegroundColor Cyan
        Invoke-PythonScript -RelativeScript 'scripts/generate-icons.py'
        Write-Host '图标已更新。' -ForegroundColor Green
    }

    'mobile:sync' {
        Assert-DependenciesInstalled
        Write-Host '构建 Web 产物并同步到 Android 工程（apps/mobile/android）...' -ForegroundColor Cyan
        Invoke-Pnpm -PnpmArgs @('run', 'mobile:sync')
        Write-Host '同步完成。可用 pwsh ./manage.ps1 mobile:android 打开 Android Studio。' -ForegroundColor Green
    }

    'mobile:android' {
        Assert-DependenciesInstalled
        Write-Host '同步并打开 Android Studio（需要 JDK 21 与 Android SDK）...' -ForegroundColor Cyan
        Invoke-InteractivePnpm -PnpmArgs @('run', 'mobile:android')
    }

    'mobile:apk:debug' {
        Assert-DependenciesInstalled
        Write-Host '同步并构建 debug APK（需要 JDK 21 与 Android SDK）...' -ForegroundColor Cyan
        Invoke-Pnpm -PnpmArgs @('run', 'mobile:apk:debug')
        Write-Host 'APK 输出：flappybird-monorepo/apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk' -ForegroundColor Green
    }
}
